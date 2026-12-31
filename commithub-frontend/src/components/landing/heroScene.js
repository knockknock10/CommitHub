import {
    AmbientLight,
    BufferGeometry,
    Color,
    DirectionalLight,
    Group,
    LineBasicMaterial,
    LineLoop,
    Mesh,
    MeshBasicMaterial,
    MeshPhysicalMaterial,
    PerspectiveCamera,
    PMREMGenerator,
    Scene,
    Shape,
    ShapeGeometry,
    SRGBColorSpace,
    TextureLoader,
    WebGLRenderer
} from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { subscribe } from "../../lib/frameLoop";
import repositories from "../../assets/work/repositories.webp";
import code from "../../assets/work/code.webp";
import issues from "../../assets/work/issues.webp";
import activity from "../../assets/work/activity.webp";
import prs from "../../assets/work/prs.webp";

const IMAGES = [repositories, activity, issues, prs, code];
const CARD = { width: 3.2, height: 2, depth: 0.06, radius: 0.1 };
const ACCENT = "#8aa0ff";

const roundedRect = ({ width, height, radius }) => {
    const x = -width / 2;
    const y = -height / 2;
    const shape = new Shape();
    shape.moveTo(x + radius, y);
    shape.lineTo(x + width - radius, y);
    shape.quadraticCurveTo(x + width, y, x + width, y + radius);
    shape.lineTo(x + width, y + height - radius);
    shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    shape.lineTo(x + radius, y + height);
    shape.quadraticCurveTo(x, y + height, x, y + height - radius);
    shape.lineTo(x, y + radius);
    shape.quadraticCurveTo(x, y, x + radius, y);
    return shape;
};

const imageFace = (shape, size) => {
    const geometry = new ShapeGeometry(shape, 8);
    const position = geometry.attributes.position;
    const uv = geometry.attributes.uv;
    for (let i = 0; i < position.count; i += 1) {
        uv.setXY(i, position.getX(i) / size.width + 0.5, position.getY(i) / size.height + 0.5);
    }
    return geometry;
};

export const mountFan = (container, { onReady, onLost } = {}) => {
    const renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.domElement.className = "ch-stage-canvas";
    renderer.domElement.setAttribute("aria-hidden", "true");
    container.appendChild(renderer.domElement);

    const scene = new Scene();
    const pmrem = new PMREMGenerator(renderer);
    const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = environment;
    scene.add(new AmbientLight(0xffffff, 0.4));
    const key = new DirectionalLight(0xffffff, 1.1);
    key.position.set(-3, 4, 5);
    scene.add(key);

    const camera = new PerspectiveCamera(26, 1, 0.1, 50);
    camera.position.set(0, 0, 9.8);

    const outline = roundedRect({ ...CARD, width: CARD.width + 0.04, height: CARD.height + 0.04 });
    const face = roundedRect({ ...CARD, width: CARD.width - 0.12, height: CARD.height - 0.12, radius: CARD.radius - 0.03 });
    const faceSize = { width: CARD.width - 0.12, height: CARD.height - 0.12 };
    const faceGeometry = imageFace(face, faceSize);
    const slabGeometry = new RoundedBoxGeometry(CARD.width, CARD.height, CARD.depth, 4, CARD.radius);
    const outlineGeometry = new BufferGeometry().setFromPoints(outline.getPoints(24));
    const glassGeometry = new ShapeGeometry(roundedRect(CARD), 8);

    const slabMaterial = new MeshPhysicalMaterial({
        color: 0xc9d3ff,
        roughness: 0.1,
        metalness: 0,
        transparent: true,
        opacity: 0.3,
        clearcoat: 1,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.4
    });
    const glassMaterial = new MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.04,
        metalness: 0,
        transparent: true,
        opacity: 0.1,
        clearcoat: 1,
        clearcoatRoughness: 0.02,
        envMapIntensity: 2.4,
        depthWrite: false
    });

    const loader = new TextureLoader();
    const textures = [];
    const materials = [slabMaterial, glassMaterial];
    const lines = [];

    const fan = new Group();
    const COUNT = IMAGES.length;

    IMAGES.forEach((url, index) => {
        const t = index - (COUNT - 1) / 2;
        const card = new Group();

        const texture = loader.load(url);
        texture.colorSpace = SRGBColorSpace;
        texture.anisotropy = 4;
        textures.push(texture);
        const faceMaterial = new MeshBasicMaterial({ map: texture, transparent: true, opacity: 0.96, toneMapped: false });
        materials.push(faceMaterial);

        const slab = new Mesh(slabGeometry, slabMaterial);
        const picture = new Mesh(faceGeometry, faceMaterial);
        picture.position.z = CARD.depth / 2 + 0.004;
        const glass = new Mesh(glassGeometry, glassMaterial);
        glass.position.z = CARD.depth / 2 + 0.01;

        const front = index === COUNT - 1;
        const edge = new LineBasicMaterial({ color: new Color(front ? ACCENT : "#ffffff"), transparent: true, opacity: front ? 0.95 : 0.55 });
        materials.push(edge);
        const rim = new LineLoop(outlineGeometry, edge);
        rim.position.z = CARD.depth / 2 + 0.012;
        lines.push(rim);

        card.add(slab, picture, glass, rim);
        card.position.set(t * 0.62, t * -0.14, index * 0.32);
        card.rotation.z = t * -0.075;
        fan.add(card);
    });

    fan.rotation.set(0.06, -0.5, 0);
    scene.add(fan);

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onPointer = (event) => {
        const box = container.getBoundingClientRect();
        pointer.tx = ((event.clientX - box.left) / box.width - 0.5) * 2;
        pointer.ty = ((event.clientY - box.top) / box.height - 0.5) * 2;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    const resize = () => {
        const { clientWidth: width, clientHeight: height } = container;
        if (!width || !height) return;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        const fit = Math.min(1, camera.aspect / 1.32);
        fan.scale.setScalar(fit);
        camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);

    let stop = null;
    let announced = false;
    const draw = (time) => {
        const seconds = time / 1000;
        pointer.x += (pointer.tx - pointer.x) * 0.06;
        pointer.y += (pointer.ty - pointer.y) * 0.06;
        fan.rotation.y = -0.5 + Math.sin(seconds * 0.5) * 0.04 + pointer.x * 0.08;
        fan.rotation.x = 0.06 + pointer.y * 0.04;
        fan.position.y = Math.sin(seconds * 0.7) * 0.05;
        renderer.render(scene, camera);
        if (!announced) {
            announced = true;
            onReady?.();
        }
    };

    const visibility = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting && !stop) stop = subscribe(draw);
        if (!entry.isIntersecting && stop) {
            stop();
            stop = null;
        }
    });
    visibility.observe(container);

    const lost = (event) => {
        event.preventDefault();
        if (stop) stop();
        stop = null;
        onLost?.();
    };
    renderer.domElement.addEventListener("webglcontextlost", lost);

    resize();

    return () => {
        if (stop) stop();
        visibility.disconnect();
        observer.disconnect();
        window.removeEventListener("pointermove", onPointer);
        renderer.domElement.removeEventListener("webglcontextlost", lost);
        [slabGeometry, faceGeometry, outlineGeometry, glassGeometry].forEach((geometry) => geometry.dispose());
        materials.forEach((material) => material.dispose());
        textures.forEach((texture) => texture.dispose());
        environment.dispose();
        pmrem.dispose();
        renderer.dispose();
        renderer.domElement.remove();
    };
};
