/** @import * as NS from "@nebular-world/script" */
// @ts-check

/** @satisfies {NS.ScriptManifest} */
const manifest = {
    api: 1,
    title: "Lava UV Flow",
    description: "Scroll the existing WebGPU terrain emissive surface textures together through their Three.js offsets. No shader replacement or texture disposal.",
    inputs: {
        terrain: {type: "entity", label: "Terrain", default: "terrain"},
        speedU: {type: "number", label: "U speed (tiles / second)", default: -0.008, min: -1, max: 1},
        speedV: {type: "number", label: "V speed (tiles / second)", default: -0.035, min: -1, max: 1},
    },
};

/** Temporarily animates UV offsets on texture views already owned by the terrain material. */
class LavaUvFlow {
    #context;
    #inputs;
    #visual;
    #textures = [];
    #seen = new Set();
    #surfaceUvs = new Set();
    #elapsed = 0;

    /**
     * Retain script configuration and the scene's supported raw visual access.
     * @param {NS.ScriptContext} context Script services.
     * @param {{terrain:string,speedU:number,speedV:number}} inputs Flow configuration.
     */
    constructor(context, inputs) {
        this.#context = context;
        this.#inputs = inputs;
    }

    /** Resolve the terrain visual and bind the existing sampled texture views once. */
    Start() {
        this.#visual = this.#context.entities.require(this.#inputs.terrain).visual;
        this.#bind();
    }

    /** Rebind current texture views when an already-started script becomes active again. */
    OnEnable() {
        if (this.#visual) this.#bind();
    }

    /** Discover the current terrain material's emissive UV branch without altering its graph. */
    #bind() {
        this.#elapsed = 0;
        this.#visual.traverse(this.#visitVisual);

        if (!this.#textures.length) {
            this.#context.log.warn("Lava UV Flow found no emissive terrain texture branch.");
        }
    }

    /**
     * Find sampled colour, normal, and emissive maps sharing the emissive surface's UV node.
     * @param {any} object Existing Three.js visual descendant.
     */
    #visitVisual = (object) => {
        if (!object.isMesh || !object.material?.emissiveNode) return;

        const material = object.material;

        this.#surfaceUvs.clear();
        material.emissiveNode.traverse(this.#visitEmission);
        material.colorNode?.traverse(this.#visitSurface);
        material.normalNode?.traverse(this.#visitSurface);
    };

    /**
     * Retain emissive surface maps; terrain splat samples do not use a texture UV matrix.
     * @param {any} node Existing public Three.js node.
     */
    #visitEmission = (node) => {
        if (!node.isTextureNode || !node.updateMatrix || !node.value?.isTexture) return;

        this.#surfaceUvs.add(node.uvNode);
        this.#remember(node.value);
    };

    /**
     * Retain surface samples using the same coordinates as an emissive texture.
     * @param {any} node Existing public Three.js node.
     */
    #visitSurface = (node) => {
        if (node.isTextureNode && node.updateMatrix && this.#surfaceUvs.has(node.uvNode)) {
            this.#remember(node.value);
        }
    };

    /**
     * Snapshot one borrowed texture's initial offset, avoiding shared-map duplicates.
     * @param {any} texture Existing Three.js texture view owned by the material resource.
     */
    #remember(texture) {
        if (this.#seen.has(texture)) return;

        this.#seen.add(texture);
        this.#textures.push({texture, u: texture.offset.x, v: texture.offset.y});
    }

    /**
     * Update UV transforms in place; texture uploads and shader recompiles are unnecessary.
     * @param {number} dt Elapsed simulation seconds.
     */
    Update(dt) {
        this.#elapsed += dt;

        const du = (this.#elapsed * this.#inputs.speedU) % 1,
            dv = (this.#elapsed * this.#inputs.speedV) % 1;

        for (const {texture, u, v} of this.#textures) {
            texture.offset.set(u + du, v + dv);
            texture.updateMatrix();
        }
    }

    /** Restore borrowed texture offsets when this animation stops. */
    OnDisable() {
        this.#restore();
    }

    /** Restore borrowed state when the owning script or scene is removed. */
    OnDestroy() {
        this.#restore();
    }

    /** Restore original offsets without replacing or disposing any material-owned resources. */
    #restore() {
        for (const {texture, u, v} of this.#textures) {
            texture.offset.set(u, v);
            texture.updateMatrix();
        }

        this.#textures.length = 0;
        this.#seen.clear();
        this.#surfaceUvs.clear();
        this.#elapsed = 0;
    }
}

export {manifest, LavaUvFlow as default};
