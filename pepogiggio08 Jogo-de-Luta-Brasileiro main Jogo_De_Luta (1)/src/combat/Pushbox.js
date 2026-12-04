import BodyBox from "./BodyBox.js";

// A Pushbox precisa ser centralizada no lutador: o
// CollisionSystem projeta posições sem direção e calcula
// a distância máxima a partir de x + offsetX.
export default class Pushbox extends BodyBox {
    constructor(config) {
        super(config);

        if (this.offsetX !== 0) {
            throw new Error(
                "A Pushbox deve ter offsetX igual a 0."
            );
        }
    }
}
