/** @import * as NS from "@nebular-world/script" */
// @ts-check


/**
 * The manifest includes the script name and also the parameters
 * that are shown in the editor. Please check the documentation
 * about supported parameter types.
 * @satisfies {NS.ScriptManifest}
 */
export const manifest = {
	api: 1,
	title: "rotame",
	inputs: {}
};

export default class MyBehavior {

	#ry = 0;
	/** @type {NS.RendererMaterial | undefined} */
	#material = undefined;
	#color=0;

	/**
	 * @param {NS.ScriptContext} context
	 * @param {NS.Inputs} inputs
	 */
	constructor(context, inputs) {
		this.context = context;
		this.inputs = inputs;
	}

	// This is executed when the component is constructed
	Awake() {

	}

	// This is executed whenever the behavior and entity become enabled
	OnEnable() {
	}

	// This is executed after Awake, when the component has been created
	// and is placed into the scene
	Start() {
		this.#material = this.context.self.renderer?.material(0);
	}

	/**
	 * This is executed every frame
	 * @param {number} dt The current time in seconds
	 */
	Update(dt) {
		if (!this.#material) return;

		this.#color+=dt*10;
		if (this.#color>255) this.#color=0;
		this.#material.color=0xff000000 + Math.floor(this.#color);
	}

	// This is executed whenever an active behavior becomes disabled
	OnDisable() {
	}

	// This is executed when the component is about to be destroyed
	OnDestroy() {}
	}
