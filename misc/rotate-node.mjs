// @ts-check
/** @import * as NS from "@nebular-world/script" */

/** @satisfies {NS.ScriptManifest} */
export const manifest = {
	api: 1,
	title: "rotate node",
	inputs: {
		node: {type: "entity-model-node", size: 12},
		spin: {type: "vector", default: [0, 0, 0], length: 3, labels:["spin x", "spin y", "spin z"]}
	}
};

export default class MyBehavior {

	/** @type {NS.Object3D | undefined} */
	#node;
	/** @type {NS.Vector3} */
	#axis;

	#speed = 0;

	/**
	 * @param {NS.ScriptContext} context
	 * @param {NS.Inputs} inputs
	 */
	constructor(context, inputs) {
		this.context = context;
		this.inputs = inputs;
		this.#axis = new this.context.math.Vector3(...this.inputs.spin);
		this.#speed = this.#axis.length() * Math.PI / 180;
		this.#axis.normalize();
	}

	// This is executed when the component is constructed
	Awake() {
		this.#node = this.context.self.modelNode(this.inputs.node);
	}

	// This is executed whenever the behavior and entity become enabled
	OnEnable() {
	}

	// This is executed after Awake, when the component has been created
	// and is placed into the scene
	Start() {
	}

	/**
	 * This is executed every frame
	 * @param {number} dt The current time in seconds
	 */
	Update(dt) {
		if (this.#speed > 0 && this.#node) {
			this.#node.rotateOnAxis(this.#axis, this.#speed * dt);
		}
	}

	// This is executed whenever an active behavior becomes disabled
	OnDisable() {
	}

	// This is executed when the component is about to be destroyed
	OnDestroy() {
	}
}
