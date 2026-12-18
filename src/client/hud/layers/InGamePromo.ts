import { LitElement, html } from "lit";
import { customElement } from "lit/decorators.js";
import { Controller } from "../../Controller";
import { GameView } from "../../view";

/**
 * Upstream's in-game ad slot (Playwire bottom-left units after the spawn
 * phase). This fork shows no ads, so the element stays mounted for
 * GameRenderer's wiring but never requests or renders anything.
 */
@customElement("in-game-promo")
export class InGamePromo extends LitElement implements Controller {
  public game: GameView;

  createRenderRoot() {
    return this;
  }

  init() {}

  tick() {}

  public hideAd(): void {}

  render() {
    return html``;
  }
}
