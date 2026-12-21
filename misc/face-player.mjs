/** @import * as NS from "@nebular-world/script" */
// @ts-check


/** @satisfies {NS.ScriptManifest} */
export const manifest = {
	api: 1,
	title: "face-player",
	inputs: {
		target:{
			type:"entity"
		}
	}
};

export default class Behavior {
	/**
	 * @param {NS.ScriptContext} context
	 * @param {NS.Inputs} inputs
	 */
	constructor(context, inputs) {
		this.context = context;
		this.inputs = inputs;
	}

	Awake() {}

	Start() {
		this.target = this.inputs.target
			? this.context.entities.get(this.inputs.target)
			: undefined;
		this.context.log.info("ONSTART - target", this.target);
	}

	/** @param {number} dt */
	Update(dt) {
		if (this.target) {
			this.context.self.transform.lookAt(this.target.transform.position);
		}
	}

	OnDestroy() {}
}
