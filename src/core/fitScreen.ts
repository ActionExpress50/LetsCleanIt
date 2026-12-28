import type Phaser from 'phaser';

/**
 * Po každé změně velikosti plochy pro hru (otočení tabletu, rozložení telefonu, rozdělené okno)
 * přepočítá velikost plátna.
 *
 * Phaser 3.90 to sám po otočení displeje nezvládne: v události `orientationchange` plátno zvětší podle staré
 * velikosti plochy a hned nato si uloží novou, takže další kontrola už žádnou změnu nevidí. Hra pak zůstane
 * oříznutá, nebo naopak maličká uprostřed.
 */
export function keepFitted(game: Phaser.Game, parent: HTMLElement): void {
  new ResizeObserver(() => {
    if (!game.scale?.canvas) return; // hra ještě nenaběhla (velikost si při startu spočítá sama)
    game.scale.getParentBounds();
    game.scale.refresh();
  }).observe(parent);
}
