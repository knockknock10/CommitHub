import crypto from 'node:crypto';
import prisma from '../config/prisma.js';

const OBJECT_ID_RE = /^[a-f\d]{24}$/i;
const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value) && !(value instanceof Date);
const idOf = (value) => {
    if (value === null || value === undefined) return value;
    if (typeof value === 'string') return value;
    if (typeof value.toHexString === 'function') return value.toHexString();
    if (typeof value === 'object' && value._id) return idOf(value._id);
    return String(value);
};

function normalize(value) {
    if (value === undefined) return undefined;
    if (value === null || value instanceof Date) return value;
    if (typeof value.toHexString === 'function') return value.toHexString();
    if (value && typeof value === 'object' && value._id !== undefined) return idOf(value._id);
    if (Array.isArray(value)) return value.map(normalize);
    if (isPlainObject(value)) {
        return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalize(item)]));
    }
    return value;
}

function normalizeJson(value) {
    if (value === undefined) return undefined;
    if (value === null) return value;
    if (value instanceof Date) return value.toISOString();
    if (typeof value.toHexString === 'function') return value.toHexString();
    if (Array.isArray(value)) return value.map(normalizeJson);
    if (isPlainObject(value)) {
        return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalizeJson(item)]));
    }
    return value;
}

const JSON_FIELDS = {
    PullRequest: new Set(['reviews', 'comments']),
    Activity: new Set(['metadata'])
};

function normalizeModelField(modelName, field, value) {
    if (!JSON_FIELDS[modelName]?.has(field)) return normalize(value);
    const normalized = normalizeJson(value);
    if (modelName !== 'PullRequest' || !['reviews', 'comments'].includes(field) || !Array.isArray(normalized)) {
        return normalized;
    }
    const now = new Date().toISOString();
    return normalized.map((item) => {
        const createdAt = item.createdAt || now;
        const embedded = { ...item };
        if (field === 'reviews' && embedded.reviewer !== undefined) embedded.reviewer = idOf(embedded.reviewer);
        if (field === 'comments' && embedded.author !== undefined) embedded.author = idOf(embedded.author);
        return {
            ...embedded,
            _id: idOf(item._id ?? item.id) || crypto.randomBytes(12).toString('hex'),
            createdAt,
            updatedAt: item.updatedAt || createdAt
        };
    });
}

function createEmbeddedDocumentArray(records = []) {
    const array = records.map((record) => ({ ...record }));
    Object.defineProperty(array, 'id', {
        enumerable: false,
        value(value) {
            const sought = idOf(value);
            return this.find((record) => idOf(record?._id ?? record?.id) === sought) || null;
        }
    });
    Object.defineProperty(array, 'push', {
        enumerable: false,
        value(...items) {
            const now = new Date().toISOString();
            const normalized = items.map((item) => {
                const createdAt = item.createdAt || now;
                return {
                    ...item,
                    _id: idOf(item._id ?? item.id) || crypto.randomBytes(12).toString('hex'),
                    createdAt,
                    updatedAt: item.updatedAt || createdAt
                };
            });
            return Array.prototype.push.apply(this, normalized);
        }
    });
    return array;
}

function mapKey(key) {
    if (key === '_id') return 'id';
    if (key.endsWith('._id')) return `${key.slice(0, -4)}.id`;
    return key;
}

function isDescending(direction) {
    return typeof direction === 'string'
        ? ['desc', 'descending', '-1'].includes(direction.trim().toLowerCase())
        : Number(direction) < 0;
}

function prismaSortDirection(direction) {
    return isDescending(direction) ? 'desc' : 'asc';
}

function regexFilter(raw, options = {}) {
    const source = raw instanceof RegExp ? raw.source : String(raw);
    const flags = raw instanceof RegExp ? raw.flags : (options.$options || '');
    if ([...flags].some((flag) => !['i', 'u', 'g', 'y', 'd'].includes(flag))) {
        throw new TypeError('Unsupported regular-expression flags in PostgreSQL adapter');
    }

    const slash = String.fromCharCode(92);
    const anchoredStart = source.startsWith('^');
    let trailingSlashes = 0;
    for (let index = source.length - 2; index >= 0 && source[index] === slash; index -= 1) {
        trailingSlashes += 1;
    }
    const anchoredEnd = source.endsWith('$') && trailingSlashes % 2 === 0;
    const body = source.slice(anchoredStart ? 1 : 0, anchoredEnd ? -1 : undefined);
    const escapable = new Set([slash, '.', '^', '$', '*', '+', '?', '(', ')', '[', ']', '{', '}', '|', '/', '-']);
    let literal = '';
    for (let index = 0; index < body.length; index += 1) {
        const char = body[index];
        if (char === slash) {
            const next = body[index + 1];
            if (!next || !escapable.has(next)) {
                throw new TypeError('Unsupported regular-expression escape in PostgreSQL adapter');
            }
            literal += next;
            index += 1;
            continue;
        }
        if ('.^$*+?()[]{}|'.includes(char)) {
            throw new TypeError('Unsupported regular-expression operator in PostgreSQL adapter');
        }
        literal += char;
    }

    const filter = anchoredStart && anchoredEnd
        ? { equals: literal }
        : anchoredStart
            ? { startsWith: literal }
            : anchoredEnd
                ? { endsWith: literal }
                : { contains: literal };
    if (flags.includes('i')) filter.mode = 'insensitive';
    return filter;
}

const LIST_FIELDS = {
    User: new Set(['repositories', 'followedUsers', 'starRepo']),
    Repository: new Set(['branches'])
};

function convertCondition(field, condition, modelName, options = {}) {
    if (condition instanceof RegExp) return regexFilter(condition);
    if (Array.isArray(condition)) return { equals: normalize(condition) };
    if (!isPlainObject(condition)) {
        if (LIST_FIELDS[modelName]?.has(field)) return { has: normalize(condition) };
        return normalize(condition);
    }

    const out = {};
    for (const [operator, raw] of Object.entries(condition)) {
        if (operator === '$options') continue;
        const value = normalize(raw);
        switch (operator) {
            case '$in':
                out[LIST_FIELDS[modelName]?.has(field) ? 'hasSome' : 'in'] = value;
                break;
            case '$nin':
                out[LIST_FIELDS[modelName]?.has(field) ? 'not' : 'notIn'] = value;
                break;
            case '$ne':
                out[LIST_FIELDS[modelName]?.has(field) ? 'not' : 'not'] = LIST_FIELDS[modelName]?.has(field) ? { has: value } : value;
                break;
            case '$gt': out.gt = value; break;
            case '$gte': out.gte = value; break;
            case '$lt': out.lt = value; break;
            case '$lte': out.lte = value; break;
            case '$exists': out[raw ? 'not' : 'equals'] = raw ? null : null; break;
            case '$regex':
                Object.assign(out, regexFilter(raw, condition));
                break;
            case '$not': out.not = convertCondition(field, raw, modelName, options); break;
            default:
                if (!operator.startsWith('$')) out[mapKey(operator)] = convertCondition(operator, raw, modelName, options);
                break;
        }
    }
    return out;
}

function convertWhere(where, modelName) {
    if (!where || Object.keys(where).length === 0) return {};
    if (!isPlainObject(where)) throw new TypeError(`Expected a filter object for ${modelName}`);
    const result = {};
    for (const [rawKey, value] of Object.entries(where)) {
        if (rawKey === '$or') result.OR = value.map((item) => convertWhere(item, modelName));
        else if (rawKey === '$and') result.AND = value.map((item) => convertWhere(item, modelName));
        else if (rawKey === '$nor') result.NOT = value.map((item) => convertWhere(item, modelName));
        else {
            const key = mapKey(rawKey);
            const condition = convertCondition(rawKey, value, modelName);
            if (rawKey === '_id' && typeof value === 'string') result.id = value;
            else result[key] = condition;
        }
    }
    return result;
}

function projectionFields(projection, fields) {
    if (!projection) return null;
    const tokens = projection.trim().split(/\s+/).filter(Boolean);
    const excluded = tokens.filter((x) => x.startsWith('-')).map((x) => x.slice(1));
    const included = tokens.filter((x) => !x.startsWith('-'));
    if (included.length) return new Set(['_id', ...included]);
    if (excluded.length) {
        return new Set([...new Set([...fields, 'createdAt', 'updatedAt'])]
            .filter((x) => !excluded.includes(x) && !(excluded.includes('_id') && x === '_id'))
            .concat('_id'));
    }
    return null;
}

function setNestedValue(target, path, value) {
    const parts = path.split('.');
    if (parts.length < 2 || parts.some((part) => !part || ['__proto__', 'prototype', 'constructor'].includes(part))) {
        throw new TypeError('Invalid nested document path');
    }

    let current = target;
    for (let index = 0; index < parts.length - 1; index += 1) {
        const key = parts[index];
        const nextIsIndex = /^\d+$/.test(parts[index + 1]);
        if (current[key] === null || typeof current[key] !== 'object') {
            current[key] = nextIsIndex ? [] : {};
        }
        current = current[key];
    }
    current[parts.at(-1)] = value;
}

function projectionTree(paths) {
    const root = {};
    for (const path of paths) {
        const parts = path.split('.');
        let current = root;
        for (let index = 0; index < parts.length; index += 1) {
            const part = parts[index];
            if (['__proto__', 'prototype', 'constructor'].includes(part)) continue;
            if (index === parts.length - 1) {
                current[part] = true;
            } else {
                if (current[part] === true) break;
                current[part] ||= {};
                current = current[part];
            }
        }
    }
    return root;
}

function applyNestedProjection(value, tree, mode) {
    if (Array.isArray(value)) return value.map((item) => applyNestedProjection(item, tree, mode));
    if (!isPlainObject(value)) return value;

    if (mode === 'include') {
        const result = {};
        if (Object.hasOwn(value, '_id')) result._id = value._id;
        for (const [key, child] of Object.entries(tree)) {
            if (child === true) {
                if (Object.hasOwn(value, key)) result[key] = value[key];
            } else if (Object.hasOwn(value, key)) {
                result[key] = applyNestedProjection(value[key], child, 'include');
            }
        }
        return result;
    }

    const result = { ...value };
    for (const [key, child] of Object.entries(tree)) {
        if (child === true) delete result[key];
        else if (Object.hasOwn(value, key)) result[key] = applyNestedProjection(value[key], child, 'exclude');
    }
    return result;
}

function sortRows(rows, sort) {
    if (!sort) return rows;
    const entries = Object.entries(sort);
    return rows.sort((a, b) => {
        for (const [rawField, direction] of entries) {
            const field = mapKey(rawField);
            const left = field === 'id' ? a._id : a[rawField];
            const right = field === 'id' ? b._id : b[rawField];
            if (left === right) continue;
            if (left === null || left === undefined) return isDescending(direction) ? 1 : -1;
            if (right === null || right === undefined) return isDescending(direction) ? -1 : 1;
            const result = left < right ? -1 : 1;
            return isDescending(direction) ? -result : result;
        }
        return 0;
    });
}

function plainRecord(row) {
    if (!row) return null;
    const recordId = row.id ?? row._id;
    const { id, _id, ...rest } = row;
    return { ...rest, _id: recordId === undefined ? undefined : String(recordId) };
}

function embeddedRecordId(record) {
    return idOf(record?._id ?? record?.id);
}

function mergeConcurrentEmbeddedArray(originalRecords, currentRecords, desiredRecords) {
    const original = Array.isArray(originalRecords) ? originalRecords : [];
    const current = Array.isArray(currentRecords) ? currentRecords : [];
    const desired = Array.isArray(desiredRecords) ? desiredRecords : [];
    const originalById = new Map(original.map((record) => [embeddedRecordId(record), record]));
    const desiredById = new Map(desired.map((record) => [embeddedRecordId(record), record]));

    // Apply removals only to elements that existed in the writer's snapshot.
    // Concurrently-added elements are not in originalById and are preserved.
    const merged = current
        .filter((record) => {
            const recordId = embeddedRecordId(record);
            return !originalById.has(recordId) || desiredById.has(recordId);
        })
        .map((record) => structuredClone(record));

    for (const desiredRecord of desired) {
        const recordId = embeddedRecordId(desiredRecord);
        const originalRecord = originalById.get(recordId);
        const currentIndex = merged.findIndex((record) => embeddedRecordId(record) === recordId);

        if (!originalRecord) {
            if (currentIndex === -1) merged.push(structuredClone(desiredRecord));
            continue;
        }

        // Update only the embedded record changed by this writer. Other
        // records appended by concurrent writers remain untouched.
        if (JSON.stringify(originalRecord) !== JSON.stringify(desiredRecord) && currentIndex !== -1) {
            merged[currentIndex] = structuredClone(desiredRecord);
        }
    }

    return merged;
}

class PrismaDocument {
    constructor(adapter, record) {
        Object.defineProperty(this, '__adapter', { value: adapter, enumerable: false });
        Object.defineProperty(this, '__originalRecord', {
            value: structuredClone(record),
            writable: true,
            enumerable: false
        });
        Object.assign(this, record);
        if (adapter.modelName === 'PullRequest') {
            if (Object.hasOwn(record, 'reviews')) this.reviews = createEmbeddedDocumentArray(this.reviews || []);
            if (Object.hasOwn(record, 'comments')) this.comments = createEmbeddedDocumentArray(this.comments || []);
        }
        Object.defineProperty(this, 'id', { get: () => this._id, enumerable: false });
    }

    set(pathOrValues, value) {
        if (isPlainObject(pathOrValues)) {
            for (const [path, nextValue] of Object.entries(pathOrValues)) {
                if (path.includes('.')) {
                    const topLevel = path.split('.', 1)[0];
                    if (!Object.hasOwn(this, topLevel)) {
                        throw new TypeError('Cannot set nested path on unselected field: ' + topLevel);
                    }
                    setNestedValue(this, path, nextValue);
                } else {
                    this[path] = nextValue;
                }
            }
        } else if (typeof pathOrValues === 'string') {
            if (pathOrValues.includes('.')) {
                const topLevel = pathOrValues.split('.', 1)[0];
                if (!Object.hasOwn(this, topLevel)) {
                    throw new TypeError('Cannot set nested path on unselected field: ' + topLevel);
                }
                setNestedValue(this, pathOrValues, value);
            } else {
                this[pathOrValues] = value;
            }
        }
        return this;
    }

    toObject() {
        return Object.fromEntries(Object.entries(this).map(([key, value]) => [key, value]));
    }

    toJSON() {
        return this.toObject();
    }

    async save() {
        const saved = await this.__adapter.saveDocument(this);
        for (const key of Object.keys(this)) delete this[key];
        Object.assign(this, saved);
        this.__originalRecord = structuredClone(saved);
        if (this.__adapter.modelName === 'PullRequest') {
            if (Object.hasOwn(this, 'reviews')) this.reviews = createEmbeddedDocumentArray(this.reviews || []);
            if (Object.hasOwn(this, 'comments')) this.comments = createEmbeddedDocumentArray(this.comments || []);
        }
        return this;
    }

    async updateOne(update) {
        return this.__adapter.updateOne({ _id: this._id }, update);
    }

    async deleteOne() {
        return this.__adapter.deleteOne({ _id: this._id });
    }

    async populate(path, select) {
        await this.__adapter.populateRecords([this], { path, select });
        return this;
    }
}

class PrismaQuery {
    constructor(adapter, action, args = []) {
        this.adapter = adapter;
        this.action = action;
        this.args = args;
        this.projection = null;
        this.populations = [];
        this.order = null;
        this.offset = 0;
        this.take = undefined;
        this.asLean = false;
        this.collationOptions = null;
        this.cached = null;
    }

    select(projection) { this.projection = projection; return this; }
    populate(path, select) {
        if (isPlainObject(path)) this.populations.push(path);
        else this.populations.push({ path, select });
        return this;
    }
    sort(order) { this.order = order; return this; }
    skip(value) { this.offset = Math.max(0, Number(value) || 0); return this; }
    limit(value) { this.take = Math.max(0, Number(value) || 0); return this; }
    lean() { this.asLean = true; return this; }
    collation(value) { this.collationOptions = value; return this; }
    exec() {
        if (!this.cached) this.cached = this.adapter.executeQuery(this);
        return this.cached;
    }
    then(resolve, reject) { return this.exec().then(resolve, reject); }
    catch(reject) { return this.exec().catch(reject); }
    finally(callback) { return this.exec().finally(callback); }
}

function applyCollation(where, collation) {
    if (!collation || collation.strength !== 2) return where;
    const visit = (value) => {
        if (Array.isArray(value)) return value.map(visit);
        if (!isPlainObject(value)) return value;
        const output = {};
        for (const [key, item] of Object.entries(value)) {
            if (typeof item === 'string') {
                output[key] = { equals: item, mode: 'insensitive' };
            } else if (['equals', 'contains', 'startsWith', 'endsWith'].some((op) => Object.hasOwn(item || {}, op))) {
                output[key] = { ...item, mode: 'insensitive' };
            } else output[key] = visit(item);
        }
        return output;
    };
    return visit(where);
}

function normalizeUpdateFields(modelName, fields) {
    return Object.fromEntries(Object.entries(fields || {})
        .map(([field, value]) => [field, normalizeModelField(modelName, field, value)]));
}

function updatePayload(update, modelName) {
    if (!isPlainObject(update)) throw new TypeError('Updates must be an object');
    const hasOperators = Object.keys(update).some((key) => key.startsWith('$'));
    if (!hasOperators) return { set: normalizeUpdateFields(modelName, update), inc: {}, addToSet: {}, push: {}, pull: {}, unset: [] };
    const result = { set: {}, inc: {}, addToSet: {}, push: {}, pull: {}, unset: [] };
    for (const [operator, fields] of Object.entries(update)) {
        if (operator === '$set') Object.assign(result.set, normalizeUpdateFields(modelName, fields));
        else if (operator === '$inc') Object.assign(result.inc, normalizeUpdateFields(modelName, fields));
        else if (operator === '$addToSet') Object.assign(result.addToSet, normalizeUpdateFields(modelName, fields));
        else if (operator === '$push') Object.assign(result.push, normalizeUpdateFields(modelName, fields));
        else if (operator === '$pull') Object.assign(result.pull, normalizeUpdateFields(modelName, fields));
        else if (operator === '$unset') result.unset.push(...Object.keys(fields));
    }
    return result;
}

function sameValue(a, b, normalizeValue = normalize) {
    return JSON.stringify(normalizeValue(a)) === JSON.stringify(normalizeValue(b));
}

function matchesPull(item, criteria, normalizeValue = normalize) {
    if (isPlainObject(criteria)) {
        return Object.entries(criteria).every(([key, value]) => sameValue(item?.[key], value, normalizeValue));
    }
    return sameValue(item, criteria, normalizeValue);
}

const MODEL_CONFIG = {};
const MODEL_MODULES = {
    User: './userModel.js', Repository: './repoModel.js', PullRequest: './pullRequestModel.js',
    Issue: './issueModel.js', Comment: './commentModel.js', ReviewComment: './reviewCommentModel.js',
    Activity: './activityModel.js', Notification: './notificationModel.js', Collaborator: './collaboratorModel.js',
    BranchProtection: './branchProtectionModel.js', Release: './releaseModel.js', Tag: './tagModel.js',
    Organization: './organizationModel.js', OrganizationMembership: './organizationMembershipModel.js',
    Team: './teamModel.js', TeamMembership: './teamMembershipModel.js', TeamRepoPermission: './teamRepoPermissionModel.js'
};
const adapterPromises = new Map();
async function loadModelAdapter(modelName) {
    const existing = MODEL_CONFIG[modelName]?.adapter;
    if (existing) return existing;
    if (!adapterPromises.has(modelName)) {
        const modulePath = MODEL_MODULES[modelName];
        if (!modulePath) throw new Error(`Unknown relation model ${modelName}`);
        adapterPromises.set(modelName, import(modulePath).then((module) => module.default));
    }
    return adapterPromises.get(modelName);
}

export function registerModelConfig(name, config) {
    MODEL_CONFIG[name] = config;
}

export function createModelAdapter(modelName, fields) {
    const delegateName = modelName[0].toLowerCase() + modelName.slice(1);
    const delegate = () => prisma[delegateName];
    const relations = MODEL_CONFIG[modelName]?.relations || {};

    const adapter = {
        modelName,
        fields,
        delegateName,
        relations,
        find(filter = {}) { return new PrismaQuery(this, 'find', [filter]); },
        findOne(filter = {}) { return new PrismaQuery(this, 'findOne', [filter]); },
        findById(id) { return new PrismaQuery(this, 'findById', [id]); },
        countDocuments(filter = {}) { return new PrismaQuery(this, 'count', [filter]); },
        exists(filter = {}) { return new PrismaQuery(this, 'exists', [filter]); },
        findOneAndUpdate(filter, update, options = {}) { return new PrismaQuery(this, 'findOneAndUpdate', [filter, update, options]); },
        findByIdAndUpdate(id, update, options = {}) { return new PrismaQuery(this, 'findByIdAndUpdate', [id, update, options]); },
        findOneAndDelete(filter) { return new PrismaQuery(this, 'findOneAndDelete', [filter]); },
        findByIdAndDelete(id) { return new PrismaQuery(this, 'findByIdAndDelete', [id]); },
        deleteMany(filter = {}) { return new PrismaQuery(this, 'deleteMany', [filter]); },
        deleteOne(filter = {}) { return new PrismaQuery(this, 'deleteOne', [filter]); },
        updateOne(filter, update) { return new PrismaQuery(this, 'updateOne', [filter, update]); },
        updateMany(filter, update) { return new PrismaQuery(this, 'updateMany', [filter, update]); },
        deleteById(id) { return this.deleteOne({ _id: id }); },
        distinct(field, filter = {}) { return new PrismaQuery(this, 'distinct', [field, filter]); },
        aggregate(pipeline = []) { return new PrismaQuery(this, 'aggregate', [pipeline]); },
        async create(data) {
            if (Array.isArray(data)) return Promise.all(data.map((item) => this.create(item)));
            try {
                const created = await delegate().create({ data: this.toPrismaData(data) });
                return this.hydrate(plainRecord(created));
            } catch (error) {
                if (error.code === 'P2002') error.code = 11000;
                throw error;
            }
        },
        async insertMany(data = [], options = {}) {
            const records = data.map((item) => {
                const record = this.toPrismaData(item);
                if (!record.id) record.id = crypto.randomBytes(12).toString('hex');
                return record;
            });
            try {
                await delegate().createMany({ data: records, skipDuplicates: Boolean(options.ordered === false) });
            } catch (error) {
                if (error.code === 'P2002') error.code = 11000;
                throw error;
            }
            const rows = await delegate().findMany({ where: { id: { in: records.map((item) => item.id) } } });
            const byId = new Map(rows.map((row) => [row.id, plainRecord(row)]));
            return records.map((record) => byId.get(record.id)).filter(Boolean).map((record) => this.hydrate(record));
        },
        async saveDocument(document) {
            const originalRecord = document.__originalRecord || {};
            const data = {};
            for (const field of fields) {
                if (!Object.hasOwn(document, field)) continue;
                const nextValue = normalizeModelField(modelName, field, document[field]);
                const originalValue = Object.hasOwn(originalRecord, field)
                    ? normalizeModelField(modelName, field, originalRecord[field])
                    : undefined;
                if (!Object.hasOwn(originalRecord, field) || JSON.stringify(nextValue) !== JSON.stringify(originalValue)) {
                    data[field] = nextValue;
                }
            }

            if (modelName === 'PullRequest' && ['reviews', 'comments'].some((field) => Object.hasOwn(data, field))) {
                const documentId = idOf(document._id);
                return prisma.$transaction(async (tx) => {
                    // Lock the parent row before merging JSONB DocumentArrays.
                    // A second writer waits, reads the first writer's result,
                    // and appends/edits only its own embedded records.
                    await tx.$queryRaw`SELECT "id" FROM "pull_requests" WHERE "id" = ${documentId} FOR UPDATE`;
                    const current = await tx.pullRequest.findUnique({ where: { id: documentId } });
                    if (!current) throw new Error(`PullRequest ${documentId} no longer exists`);

                    for (const field of ['reviews', 'comments']) {
                        if (!Object.hasOwn(data, field)) continue;
                        data[field] = mergeConcurrentEmbeddedArray(
                            originalRecord[field] || [],
                            current[field] || [],
                            data[field] || []
                        );
                    }

                    const updated = await tx.pullRequest.update({
                        where: { id: documentId },
                        data: { ...data, updatedAt: new Date() }
                    });
                    return plainRecord(updated);
                }, { maxWait: 10000, timeout: 30000 });
            }

            if (Object.keys(data).length === 0) {
                const current = await delegate().findUnique({ where: { id: idOf(document._id) } });
                if (!current) throw new Error(`${modelName} ${idOf(document._id)} no longer exists`);
                return plainRecord(current);
            }

            const updated = await delegate().update({
                where: { id: idOf(document._id) },
                data: { ...data, updatedAt: new Date() }
            });
            return plainRecord(updated);
        },
        toPrismaData(input) {
            const source = input?.toObject ? input.toObject() : input || {};
            const data = {};
            if (source._id !== undefined || source.id !== undefined) data.id = idOf(source._id ?? source.id);
            for (const field of fields) {
                if (source[field] !== undefined) data[field] = normalizeModelField(modelName, field, source[field]);
            }
            if (source.createdAt !== undefined) data.createdAt = source.createdAt;
            if (source.updatedAt !== undefined) data.updatedAt = source.updatedAt;
            return data;
        },
        hydrate(record, lean = false) {
            if (!record) return null;
            const result = plainRecord(record);
            return lean ? result : new PrismaDocument(this, result);
        },
        async findRaw(filter = {}, query = {}) {
            const where = applyCollation(convertWhere(filter, modelName), query.collationOptions);
            const rows = await delegate().findMany({
                where,
                skip: query.offset || 0,
                take: query.take,
                orderBy: query.order ? Object.entries(query.order).map(([k, v]) => ({ [mapKey(k)]: prismaSortDirection(v) })) : undefined
            });
            return rows.map(plainRecord);
        },
        async populateRecords(records, population) {
            if (!records.length) return records;
            const path = population.path;
            if (!path) return records;
            const pieces = path.split('.');
            if (pieces.length > 1) {
                const [head, ...tail] = pieces;
                if (['reviews', 'comments'].includes(head) && Array.isArray(records[0][head])) {
                    const childField = tail[0];
                    const ids = records.flatMap((record) => (record[head] || []).map((item) => idOf(item?.[childField])).filter(Boolean));
                    const users = await prisma.user.findMany({ where: { id: { in: ids } }, select: this.userSelect(population.select) });
                    const byId = new Map(users.map((user) => [user.id, plainRecord(user)]));
                    for (const record of records) {
                        const populated = (record[head] || []).map((item) => ({
                        ...item,
                        [childField]: byId.get(idOf(item?.[childField])) || item?.[childField]
                    }));
                    record[head] = createEmbeddedDocumentArray(populated);
                    }
                    return records;
                }
                return records;
            }
            const relation = relations[path];
            if (!relation) return records;
            const ids = [...new Set(records.map((record) => idOf(record[path])).filter(Boolean))];
            if (!ids.length) {
                for (const record of records) if (record[path] === undefined) record[path] = null;
                return records;
            }
            const target = prisma[relation.delegate];
            const select = this.relatedSelect(relation.model, population.select, relation.targetFields);
            if (population.populate) {
                const nested = Array.isArray(population.populate) ? population.populate : [population.populate];
                for (const item of nested) {
                    const nestedPath = typeof item === 'string' ? item : item.path;
                    if (nestedPath && MODEL_CONFIG[relation.model]?.relations?.[nestedPath]) {
                        // Select only the scalar foreign-key column here.
                        // populateRecords performs a second query using the
                        // nested projection, which excludes private fields.
                        select[nestedPath === '_id' ? 'id' : nestedPath] = true;
                    }
                }
            }
            const relatedRows = await target.findMany({ where: { id: { in: ids } }, select });
            const byId = new Map(relatedRows.map((row) => [row.id, plainRecord(row)]));
            for (const record of records) {
                const related = byId.get(idOf(record[path])) || null;
                record[path] = related;
                if (related && population.populate) {
                    const next = Array.isArray(population.populate) ? population.populate : [population.populate];
                    const targetAdapter = await loadModelAdapter(relation.model);
                    for (const nested of next) await targetAdapter.populateRecords([related], nested.path ? nested : { path: nested });
                }
            }
            return records;
        },
        userSelect(projection) { return this.relatedSelect('User', projection); },
        relatedSelect(targetModel, projection, defaults) {
            const selected = projectionFields(projection, MODEL_CONFIG[targetModel]?.fields || []);
            const fieldsSet = selected || new Set(defaults || MODEL_CONFIG[targetModel]?.fields || []);
            const select = { id: true };
            for (const field of fieldsSet) {
                if (field !== '_id' && field !== 'password' && (MODEL_CONFIG[targetModel]?.fields || []).includes(field)) select[field] = true;
            }
            return select;
        },
        async applyUpdate(current, update, { touchTimestamp = true } = {}) {
            const changes = updatePayload(update, modelName);
            const data = {};
            for (const [key, value] of Object.entries(changes.set)) {
                const field = mapKey(key);
                data[field] = normalizeModelField(modelName, field, value);
            }
            for (const [key, amount] of Object.entries(changes.inc)) {
                const field = mapKey(key);
                data[field] = Number(current[field] || 0) + Number(amount);
            }
            for (const [key, value] of Object.entries(changes.addToSet)) {
                const field = mapKey(key);
                const additions = isPlainObject(value) && Array.isArray(value.$each) ? value.$each : [value];
                const existing = Array.isArray(current[field]) ? current[field] : [];
                data[field] = [...existing];
                const normalizeValue = (item) => normalizeModelField(modelName, field, item);
                for (const item of additions) {
                    if (!data[field].some((entry) => sameValue(entry, item, normalizeValue))) {
                        data[field].push(normalizeValue(item));
                    }
                }
            }
            for (const [key, value] of Object.entries(changes.push)) {
                const field = mapKey(key);
                const additions = isPlainObject(value) && Array.isArray(value.$each) ? value.$each : [value];
                data[field] = [
                    ...(Array.isArray(current[field]) ? current[field] : []),
                    ...normalizeModelField(modelName, field, additions)
                ];
            }
            for (const [key, criteria] of Object.entries(changes.pull)) {
                const field = mapKey(key);
                const normalizeValue = (value) => normalizeModelField(modelName, field, value);
                data[field] = (Array.isArray(current[field]) ? current[field] : [])
                    .filter((item) => !matchesPull(item, criteria, normalizeValue));
            }
            for (const key of changes.unset) {
                const field = mapKey(key);
                if (fields.includes(field)) data[field] = null;
            }
            if (!Object.keys(data).length) return current;
            data.updatedAt = touchTimestamp ? new Date() : current.updatedAt;
            return plainRecord(await delegate().update({ where: { id: current._id }, data }));
        },
        async updateAtomicList(filter, operator, field, values, { touchTimestamp = true } = {}) {
            const rows = await this.findRaw(filter, { take: 1 });
            if (!rows.length) return { acknowledged: true, matchedCount: 0, modifiedCount: 0 };

            const rowId = rows[0]._id;
            const sourceItems = isPlainObject(values) && Array.isArray(values.$each) ? values.$each : (Array.isArray(values) ? values : [values]);
            const items = sourceItems.map(normalize);
            let modified = false;
            for (const item of items) {
                let count = 0;
                // Column names are selected only from this explicit allow-list;
                // all values remain SQL parameters. These conditional array
                // updates make $addToSet/$pull safe under concurrent requests.
                if (modelName === 'User' && field === 'starRepo') {
                    if (operator === '$addToSet') {
                        count = await prisma.$executeRaw`UPDATE "users" SET "starRepo" = array_append(COALESCE("starRepo", ARRAY[]::text[]), ${item}), "updatedAt" = CASE WHEN ${touchTimestamp} THEN NOW() ELSE "updatedAt" END WHERE "id" = ${rowId} AND NOT (${item} = ANY(COALESCE("starRepo", ARRAY[]::text[])))`;
                    } else {
                        count = await prisma.$executeRaw`UPDATE "users" SET "starRepo" = array_remove(COALESCE("starRepo", ARRAY[]::text[]), ${item}), "updatedAt" = CASE WHEN ${touchTimestamp} THEN NOW() ELSE "updatedAt" END WHERE "id" = ${rowId} AND (${item} = ANY(COALESCE("starRepo", ARRAY[]::text[])))`;
                    }
                } else if (modelName === 'User' && field === 'repositories') {
                    if (operator === '$addToSet') {
                        count = await prisma.$executeRaw`UPDATE "users" SET "repositories" = array_append(COALESCE("repositories", ARRAY[]::text[]), ${item}), "updatedAt" = CASE WHEN ${touchTimestamp} THEN NOW() ELSE "updatedAt" END WHERE "id" = ${rowId} AND NOT (${item} = ANY(COALESCE("repositories", ARRAY[]::text[])))`;
                    } else {
                        count = await prisma.$executeRaw`UPDATE "users" SET "repositories" = array_remove(COALESCE("repositories", ARRAY[]::text[]), ${item}), "updatedAt" = CASE WHEN ${touchTimestamp} THEN NOW() ELSE "updatedAt" END WHERE "id" = ${rowId} AND (${item} = ANY(COALESCE("repositories", ARRAY[]::text[])))`;
                    }
                } else if (modelName === 'User' && field === 'followedUsers') {
                    if (operator === '$addToSet') {
                        count = await prisma.$executeRaw`UPDATE "users" SET "followedUsers" = array_append(COALESCE("followedUsers", ARRAY[]::text[]), ${item}), "updatedAt" = CASE WHEN ${touchTimestamp} THEN NOW() ELSE "updatedAt" END WHERE "id" = ${rowId} AND NOT (${item} = ANY(COALESCE("followedUsers", ARRAY[]::text[])))`;
                    } else {
                        count = await prisma.$executeRaw`UPDATE "users" SET "followedUsers" = array_remove(COALESCE("followedUsers", ARRAY[]::text[]), ${item}), "updatedAt" = CASE WHEN ${touchTimestamp} THEN NOW() ELSE "updatedAt" END WHERE "id" = ${rowId} AND (${item} = ANY(COALESCE("followedUsers", ARRAY[]::text[])))`;
                    }
                } else if (modelName === 'Repository' && field === 'branches') {
                    if (operator === '$addToSet') {
                        count = await prisma.$executeRaw`UPDATE "repositories" SET "branches" = array_append(COALESCE("branches", ARRAY[]::text[]), ${item}), "updatedAt" = CASE WHEN ${touchTimestamp} THEN NOW() ELSE "updatedAt" END WHERE "id" = ${rowId} AND NOT (${item} = ANY(COALESCE("branches", ARRAY[]::text[])))`;
                    } else {
                        count = await prisma.$executeRaw`UPDATE "repositories" SET "branches" = array_remove(COALESCE("branches", ARRAY[]::text[]), ${item}), "updatedAt" = CASE WHEN ${touchTimestamp} THEN NOW() ELSE "updatedAt" END WHERE "id" = ${rowId} AND (${item} = ANY(COALESCE("branches", ARRAY[]::text[])))`;
                    }
                } else {
                    return null;
                }
                modified ||= count > 0;
            }
            return { acknowledged: true, matchedCount: 1, modifiedCount: modified ? 1 : 0 };
        },
        async updateOne(filter, update, { touchTimestamp = true } = {}) {
            const changes = updatePayload(update, modelName);
            const arrayOps = Object.entries(changes.addToSet).map(([field, value]) => ['$addToSet', field, value])
                .concat(Object.entries(changes.pull).map(([field, value]) => ['$pull', field, value]));
            if (arrayOps.length === 1 && Object.keys(changes.set).length === 0 && Object.keys(changes.inc).length === 0 &&
                Object.keys(changes.push).length === 0 && changes.unset.length === 0) {
                const [operator, field, values] = arrayOps[0];
                const atomicResult = await this.updateAtomicList(filter, operator, field, values, { touchTimestamp });
                if (atomicResult) return atomicResult;
            }
            const rows = await this.findRaw(filter, { take: 1 });
            if (!rows.length) return { acknowledged: true, matchedCount: 0, modifiedCount: 0 };
            const incrementFields = Object.entries(changes.inc);
            const hasOtherChanges = Object.keys(changes.set).length || Object.keys(changes.addToSet).length ||
                Object.keys(changes.push).length || Object.keys(changes.pull).length || changes.unset.length;
            if (incrementFields.length && !hasOtherChanges) {
                const data = Object.fromEntries(incrementFields.map(([key, amount]) => [mapKey(key), { increment: Number(amount) }]));
                if (touchTimestamp) data.updatedAt = new Date();
                await delegate().update({ where: { id: rows[0]._id }, data });
                const changed = incrementFields.some(([, amount]) => Number(amount) !== 0);
                return { acknowledged: true, matchedCount: 1, modifiedCount: changed ? 1 : 0 };
            }
            const before = JSON.stringify(rows[0]);
            const after = await this.applyUpdate(rows[0], update, { touchTimestamp });
            const comparable = (record) => JSON.stringify(Object.fromEntries(Object.entries(record).filter(([key]) => key !== 'updatedAt')));
            return { acknowledged: true, matchedCount: 1, modifiedCount: comparable(rows[0]) === comparable(after) ? 0 : 1 };
        },
        async executeQuery(query) {
            const [filter, update, options] = query.args;
            switch (query.action) {
                case 'find':
                case 'findOne':
                case 'findById': {
                    const where = query.action === 'findById' ? { _id: filter } : filter;
                    let rows = await this.findRaw(where, query);
                    if (query.action === 'findOne' || query.action === 'findById') rows = rows.slice(0, 1);
                    for (const population of query.populations) await this.populateRecords(rows, population);
                    const projected = rows.map((record) => this.applyProjection(record, query.projection));
                    const mapped = projected.map((record) => query.asLean ? record : new PrismaDocument(this, record));
                    return query.action === 'findOne' || query.action === 'findById' ? mapped[0] || null : mapped;
                }
                case 'count': {
                    return delegate().count({ where: applyCollation(convertWhere(filter, modelName), query.collationOptions) });
                }
                case 'exists': {
                    const row = await delegate().findFirst({ where: convertWhere(filter, modelName), select: { id: true } });
                    return row ? { _id: row.id } : null;
                }
                case 'updateOne': return this.updateOne(filter, update);
                case 'updateMany': {
                    const changes = updatePayload(update, modelName);
                    const incrementFields = Object.entries(changes.inc);
                    const hasOtherChanges = Object.keys(changes.set).length || Object.keys(changes.addToSet).length ||
                        Object.keys(changes.push).length || Object.keys(changes.pull).length || changes.unset.length;
                    if (incrementFields.length && !hasOtherChanges) {
                        const data = Object.fromEntries(incrementFields.map(([key, amount]) => [mapKey(key), { increment: Number(amount) }]));
                        data.updatedAt = new Date();
                        const result = await delegate().updateMany({ where: convertWhere(filter, modelName), data });
                        const changed = incrementFields.some(([, amount]) => Number(amount) !== 0);
                        return { acknowledged: true, matchedCount: result.count, modifiedCount: changed ? result.count : 0 };
                    }
                    const rows = await this.findRaw(filter);
                    let modifiedCount = 0;
                    for (const row of rows) {
                        const before = JSON.stringify(row);
                        const after = await this.applyUpdate(row, update);
                        if (before !== JSON.stringify(after)) modifiedCount += 1;
                    }
                    return { acknowledged: true, matchedCount: rows.length, modifiedCount };
                }
                case 'findOneAndUpdate':
                case 'findByIdAndUpdate': {
                    const targetFilter = query.action === 'findByIdAndUpdate' ? { _id: filter } : filter;
                    const current = (await this.findRaw(targetFilter, { take: 1 }))[0];
                    if (!current) {
                        if (!options?.upsert) return null;
                        const changes = updatePayload(update, modelName);
                        const createData = { ...targetFilter, ...changes.set };
                        for (const [field, amount] of Object.entries(changes.inc)) createData[field] = Number(amount);
                        for (const [field, values] of Object.entries(changes.addToSet)) createData[field] = Array.isArray(values) ? values : [values];
                        const created = await delegate().create({ data: this.toPrismaData(createData) });
                        const chosen = this.hydrate(plainRecord(created));
                        for (const population of query.populations) await this.populateRecords([chosen], population);
                        const projected = this.applyProjection(chosen, query.projection);
                        return query.asLean ? projected : new PrismaDocument(this, projected);
                    }
                    const before = this.hydrate(current);
                    const changes = updatePayload(update, modelName);
                    const incrementFields = Object.entries(changes.inc);
                    const hasOtherChanges = Object.keys(changes.set).length || Object.keys(changes.addToSet).length ||
                        Object.keys(changes.push).length || Object.keys(changes.pull).length || changes.unset.length;
                    let after;
                    const hasSetChanges = Object.keys(changes.set).length > 0;
                    const hasArrayChanges = Object.keys(changes.addToSet).length || Object.keys(changes.push).length || Object.keys(changes.pull).length;
                    if (!hasSetChanges && !incrementFields.length && !hasArrayChanges && !changes.unset.length) {
                        // Preserve Mongo-compatible no-op semantics for {} and {$set: {}}.
                        after = before;
                    } else if (hasSetChanges && !incrementFields.length && !hasArrayChanges && !changes.unset.length) {
                        // A read followed by update({ where: { id } }) is not a
                        // compare-and-set: two requests can both read the same
                        // state and both overwrite it. Keep the original filter
                        // in the UPDATE predicate so conditional transitions
                        // (for example open -> merged) are atomic in PostgreSQL.
                        const result = await delegate().updateMany({
                            where: {
                                ...convertWhere(targetFilter, modelName),
                                id: current._id
                            },
                            data: {
                                ...Object.fromEntries(Object.entries(changes.set).map(([key, value]) => [mapKey(key), value])),
                                updatedAt: new Date()
                            }
                        });
                        if (result.count === 0) return null;
                        const updated = await delegate().findUnique({
                            where: { id: current._id }
                        });
                        after = this.hydrate(plainRecord(updated));
                    } else if (incrementFields.length && !hasOtherChanges) {
                        const data = Object.fromEntries(incrementFields.map(([key, amount]) => [mapKey(key), { increment: Number(amount) }]));
                        data.updatedAt = new Date();
                        const updated = await delegate().update({ where: { id: current._id }, data });
                        after = this.hydrate(plainRecord(updated));
                    } else {
                        after = this.hydrate(await this.applyUpdate(current, update));
                    }
                    const chosen = options?.new || options?.returnDocument === 'after' ? after : before;
                    for (const population of query.populations) await this.populateRecords([chosen], population);
                    const projected = this.applyProjection(chosen, query.projection);
                    return query.asLean ? projected : new PrismaDocument(this, projected);
                }
                case 'findOneAndDelete':
                case 'findByIdAndDelete': {
                    const targetFilter = query.action === 'findByIdAndDelete' ? { _id: filter } : filter;
                    const row = (await this.findRaw(targetFilter, { take: 1 }))[0];
                    if (!row) return null;
                    await delegate().delete({ where: { id: row._id } });
                    return this.hydrate(row);
                }
                case 'deleteMany':
                case 'deleteOne': {
                    if (query.action === 'deleteMany') {
                        const result = await delegate().deleteMany({ where: convertWhere(filter, modelName) });
                        return { acknowledged: true, deletedCount: result.count };
                    }
                    const row = (await this.findRaw(filter, { take: 1 }))[0];
                    if (!row) return { acknowledged: true, deletedCount: 0 };
                    await delegate().delete({ where: { id: row._id } });
                    return { acknowledged: true, deletedCount: 1 };
                }
                case 'distinct': {
                    const [field, where] = query.args;
                    const rows = await this.findRaw(where);
                    const values = rows.map((row) => row[field]).filter((value) => value !== null && value !== undefined);
                    return [...new Map(values.map((value) => [JSON.stringify(value), value])).values()];
                }
                case 'aggregate': return this.runAggregate(query.args[0]);
                default: throw new Error(`Unsupported ${modelName} query operation: ${query.action}`);
            }
        },
        applyProjection(record, projection) {
            const selected = projectionFields(projection, fields);
            if (!selected) return record;
            const result = { _id: record._id };
            for (const field of selected) {
                if (field === '_id' || field.includes('.')) continue;
                if (Object.hasOwn(record, field)) result[field] = record[field];
            }

            // Mongo/Mongoose-style nested projections apply to embedded JSONB
            // values after the parent row is read. Group paths by JSONB column
            // so multiple includes/excludes are merged instead of overwriting.
            const nested = new Map();
            for (const token of projection.trim().split(/\s+/).filter((field) => field.includes('.'))) {
                const excluded = token.startsWith('-');
                const [topLevel, ...parts] = (excluded ? token.slice(1) : token).split('.');
                if (!topLevel || parts.length === 0) continue;
                const entry = nested.get(topLevel) || { includes: [], excludes: [] };
                entry[excluded ? 'excludes' : 'includes'].push(parts.join('.'));
                nested.set(topLevel, entry);
            }

            for (const [topLevel, paths] of nested) {
                if (!Object.hasOwn(record, topLevel)) continue;
                let value = Object.hasOwn(result, topLevel) ? result[topLevel] : record[topLevel];
                if (paths.includes.length) {
                    value = applyNestedProjection(value, projectionTree(paths.includes), 'include');
                }
                if (paths.excludes.length) {
                    value = applyNestedProjection(value, projectionTree(paths.excludes), 'exclude');
                }
                result[topLevel] = value;
            }
            return result;
        },
        async runAggregate(pipeline) {
            let rows = [];
            for (const stage of pipeline) {
                if (stage.$match) rows = await this.findRaw(stage.$match);
                else if (stage.$group) {
                    const keyExpr = stage.$group._id;
                    const keyField = typeof keyExpr === 'string' && keyExpr.startsWith('$') ? keyExpr.slice(1) : null;
                    const groups = new Map();
                    for (const row of rows) {
                        const key = keyField ? row[keyField] : keyExpr;
                        const groupKey = key === undefined ? 'null' : String(key);
                        const entry = groups.get(groupKey) || { _id: key };
                        for (const [name, expression] of Object.entries(stage.$group)) {
                            if (name === '_id') continue;
                            if (expression?.$sum !== undefined) entry[name] = (entry[name] || 0) + (typeof expression.$sum === 'number' ? expression.$sum : 1);
                        }
                        groups.set(groupKey, entry);
                    }
                    rows = [...groups.values()];
                } else if (stage.$sort) rows = sortRows(rows, stage.$sort);
                else if (stage.$limit) rows = rows.slice(0, stage.$limit);
                else if (stage.$project) rows = rows.map((row) => Object.fromEntries(Object.entries(stage.$project).filter(([, include]) => include).map(([field]) => [field, field === '_id' ? row._id : row[field]])));
                else throw new Error(`Unsupported aggregation stage for ${modelName}: ${Object.keys(stage)[0]}`);
            }
            return rows;
        }
    };

    adapter.collection = {
        updateOne: (filter, update) => adapter.updateOne(filter, update, { touchTimestamp: false })
    };

    MODEL_CONFIG[modelName] = { ...(MODEL_CONFIG[modelName] || {}), fields, adapter };
    return adapter;
}

export function isValidObjectId(value) {
    return typeof value === 'string' && OBJECT_ID_RE.test(value);
}
