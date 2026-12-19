export interface SpriteAssets {
  timmy: HTMLImageElement | null;
  timmyReady: boolean;
}

export function loadSprites(): SpriteAssets {
  const assets: SpriteAssets = {
    timmy: null,
    timmyReady: false,
  };

  if (typeof Image === 'undefined') {
    return assets;
  }

  const img = new Image();
  img.onload = () => {
    assets.timmy = img;
    assets.timmyReady = true;
  };
  img.onerror = () => {
    assets.timmy = null;
    assets.timmyReady = false;
  };
  img.src = './assets/timmy.png';

  return assets;
}
