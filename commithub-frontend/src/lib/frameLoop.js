/*
 * The single requestAnimationFrame loop for the site. Scroll motion and the
 * 3D scene subscribe a callback; the loop runs only while something is
 * subscribed, so an idle page costs nothing.
 */
const tasks = new Set();
let frame = 0;

const run = (time) => {
    frame = 0;
    tasks.forEach((task) => task(time));
    if (tasks.size) frame = requestAnimationFrame(run);
};

export const subscribe = (task) => {
    tasks.add(task);
    if (!frame) frame = requestAnimationFrame(run);
    return () => tasks.delete(task);
};
