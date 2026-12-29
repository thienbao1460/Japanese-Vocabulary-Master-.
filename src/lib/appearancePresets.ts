import heroToriiImg from '../assets/images/hero_nihongo_torii_1798548799069.jpg';
import fujiSpringImg from '../assets/images/culture_fuji_spring_1798548798514.jpg';
import kyotoFestivalImg from '../assets/images/culture_kyoto_festival_1798548797752.jpg';
import matchaWagashiImg from '../assets/images/culture_matcha_wagashi_1798548797531.jpg';
import studyBannerImg from '../assets/images/hero_study_banner_1798347886465.jpg';

export interface WallpaperPreset {
  id: string;
  label: string;
  src: string;
}

export const WALLPAPER_PRESETS: WallpaperPreset[] = [
  { id: 'torii', label: 'Cổng Torii & Phú Sĩ', src: heroToriiImg },
  { id: 'fuji', label: 'Xuân núi Phú Sĩ', src: fujiSpringImg },
  { id: 'kyoto', label: 'Đêm đèn lồng Kyoto', src: kyotoFestivalImg },
  { id: 'matcha', label: 'Trà đạo & Wagashi', src: matchaWagashiImg },
  { id: 'study', label: 'Góc học tập', src: studyBannerImg },
];

export const BG_COLOR_SWATCHES: Array<{ label: string; color: string }> = [
  { label: 'Giấy Washi', color: '#faf7f5' },
  { label: 'Hồng Sakura', color: '#fdf0f1' },
  { label: 'Xanh Trà đạo', color: '#f0f5ee' },
  { label: 'Xanh Chàm nhạt', color: '#eef3fa' },
  { label: 'Tím Tử đằng', color: '#f3effb' },
  { label: 'Kem ấm', color: '#f9f3e8' },
  { label: 'Đen Sumi', color: '#141213' },
  { label: 'Đêm Kyoto', color: '#121826' },
];

export function resolveWallpaperSrc(presetId: string | null): string | null {
  if (!presetId) return null;
  return WALLPAPER_PRESETS.find((p) => p.id === presetId)?.src ?? null;
}
