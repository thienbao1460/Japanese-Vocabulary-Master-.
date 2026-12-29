import { Check, Coins, Gem, ShoppingBag, Sparkles } from 'lucide-react';
import { PlatformLocalState, ShopItem, ThemePreset } from '../types';
import { SHOP_ITEMS } from '../lib/ecosystem';

interface RewardShopViewProps {
  platformState: PlatformLocalState;
  onBuyItem: (item: ShopItem) => void;
  onEquipItem: (item: ShopItem) => void;
  onApplyTheme: (preset: ThemePreset) => void;
}

export function RewardShopView({
  platformState,
  onBuyItem,
  onEquipItem,
  onApplyTheme,
}: RewardShopViewProps) {
  const sections: Array<{ type: ShopItem['type']; title: string; subtitle: string }> = [
    { type: 'title', title: 'Danh hiệu cá nhân', subtitle: 'Hiển thị nổi bật bên cạnh tên của bạn.' },
    { type: 'frame', title: 'Khung ảnh đại diện', subtitle: 'Trang trí vòng viền cho avatar cá nhân.' },
    { type: 'theme', title: 'Bảng màu giao diện', subtitle: 'Các chủ đề lấy cảm hứng từ văn hóa Nhật Bản.' },
  ];

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border theme-surface p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold text-[var(--text-primary)] flex items-center gap-2">
            <ShoppingBag className="w-6 h-6 text-[var(--accent)]" />
            <span>Cửa hàng phần thưởng</span>
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            Đổi Xu và Ngọc kiếm được từ quá trình học tập lấy danh hiệu, khung viền và giao diện. Không dùng tiền thật.
          </p>
        </div>

        <div className="flex items-center gap-5 text-sm font-mono-num font-bold shrink-0">
          <div className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
            <Coins className="w-5 h-5" />
            <span>{platformState.coins} Xu</span>
          </div>
          <div className="flex items-center gap-1.5 text-sky-600 dark:text-sky-400">
            <Gem className="w-5 h-5" />
            <span>{platformState.gems} Ngọc</span>
          </div>
        </div>
      </section>

      {sections.map((sec) => {
        const items = SHOP_ITEMS.filter((i) => i.type === sec.type);
        return (
          <section key={sec.type} className="space-y-3">
            <div>
              <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                {sec.title}
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">{sec.subtitle}</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {items.map((item) => {
                const owned = platformState.ownedShopItems.includes(item.id);
                const equipped =
                  (item.type === 'title' && platformState.equippedTitle === item.previewValue) ||
                  (item.type === 'frame' && platformState.equippedFrame === item.previewValue) ||
                  (item.type === 'theme' && platformState.themePreset === item.previewValue);
                const canAfford =
                  platformState.coins >= item.costCoins && platformState.gems >= item.costGems;

                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border theme-surface p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      {item.type === 'frame' && (
                        <div className={`w-12 h-12 rounded-full bg-[var(--accent-soft)] flex items-center justify-center font-jp font-bold text-[var(--accent)] ${item.previewValue}`}>
                          日
                        </div>
                      )}
                      {item.type === 'title' && (
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>{item.previewValue}</span>
                        </div>
                      )}
                      <h4 className="font-bold text-sm text-[var(--text-primary)]">{item.name}</h4>
                      <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                        {item.description}
                      </p>
                    </div>

                    <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)]/70">
                      <div className="text-xs font-mono-num text-[var(--text-secondary)]">
                        {item.costCoins > 0 ? `${item.costCoins} Xu` : ''}
                        {item.costCoins > 0 && item.costGems > 0 ? ' · ' : ''}
                        {item.costGems > 0 ? `${item.costGems} Ngọc` : ''}
                      </div>

                      {equipped ? (
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                          <Check className="w-4 h-4" />
                          Đang trang bị
                        </div>
                      ) : owned || item.type === 'theme' && owned ? (
                        <button
                          type="button"
                          onClick={() =>
                            item.type === 'theme'
                              ? onApplyTheme(item.previewValue as ThemePreset)
                              : onEquipItem(item)
                          }
                          className="w-full py-2 px-3 rounded-xl border border-[var(--accent)] text-[var(--accent)] text-xs font-semibold hover:bg-[var(--accent-soft)] cursor-pointer"
                        >
                          Trang bị
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onBuyItem(item)}
                          className="w-full py-2 px-3 rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-45 text-[var(--accent-text)] text-xs font-semibold cursor-pointer disabled:cursor-not-allowed"
                        >
                          {canAfford ? 'Đổi ngay' : 'Chưa đủ Xu/Ngọc'}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
