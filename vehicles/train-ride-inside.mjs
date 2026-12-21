/** @import * as NS from "@nebular-world/script" */

/** @satisfies {NS.ScriptManifest} */
const manifest = {
	api: 1,
	title: "Train Ride Inside",
	inputs: {
		camera: {type: "string", label: "Walking Camera"},
		boardingMarker: {type: "entity", label: "Boarding Marker"},
		exitMarker: {type: "entity", label: "Exit Marker"},
		exitInteraction: {type: "entity", label: "Interior Exit Interaction"},
	},
};

class MetroRideInside {
	/**
	 * @param {NS.ScriptContext} context Editor-authored train and live world access.
	 * @param {{camera: string, boardingMarker: string, exitMarker: string, exitInteraction: string}} inputs Ride configuration.
	 */
	constructor(context, inputs) {
		this.context = context;
		this.inputs = inputs;
	}

	/** Board or leave the train when its Ride interaction completes. */
	Start() {
		const {events, entities, camera, self} = this.context;

		events.on("interaction", (event) => {
			if (event.phase !== "released") return;

			const
				rider = entities.get(event.interactor),
				character = rider?.character;

			if (!rider || !character) return;

			if (character.carrier === self.id) {
				if (event.entity !== self.id && event.entity !== this.inputs.exitInteraction) return;

				const exit = entities.require(this.inputs.exitMarker);
				character.detach();
				rider.transform.position = exit.transform.worldPosition;
				camera.setActive();
				return;
			}

			if (event.entity !== self.id) return;

			const board = entities.require(this.inputs.boardingMarker);
			character.attach(self.id, {floor: board.transform.worldPosition});
			camera.setActive(this.inputs.camera);
		});
	}
}

export {manifest, MetroRideInside as default};
