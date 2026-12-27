import { useEffect, useMemo, useState } from 'react';
import Planet from '../components/Planet';
import { PageHeader, ResourceIcon } from '../components/Common';
import Icon from '../components/Icon';
import { useApp } from '../state';
import { useT } from '../lib/useT';
import { num } from '../lib/date';
import { hasResources } from '../lib/scoring';
import { evolutionOf } from '../lib/game';
import { BUILD_CATEGORIES, BUILD_ITEMS, buildCounts, buildItem, type BuildItemInfo } from '../lib/builds';
import type { BuildCategoryId, BuildItemId, PlanetSeed } from '../types';

export default function Develop({ onBack }: { onBack: () => void }) {
  const app = useApp();
  const { lang } = useT();
  const fa = lang === 'fa';
  const planet = app.data.planet;
  const [category, setCategory] = useState<BuildCategoryId>('plants');
  const [selectedItem, setSelectedItem] = useState<BuildItemId | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);

  useEffect(() => {
    if (!viewerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setViewerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [viewerOpen]);
  const counts = useMemo(() => buildCounts(planet.builds), [planet.builds]);
  const items = BUILD_ITEMS.filter((item) => item.category === category);
  const selected = selectedItem ? buildItem(selectedItem) : undefined;
  const totalUnits = planet.builds.reduce((sum, region) => sum + region.units, 0);
  const regionCount = planet.builds.length;

  const nameOf = (item: BuildItemInfo) => fa ? item.name : item.nameEn;
  const descriptionOf = (item: BuildItemInfo) => fa ? item.description : item.descriptionEn;

  const placeAt = (position: PlanetSeed) => {
    if (!selected) return;
    if (!hasResources(planet.resources, selected.cost)) {
      app.notify(fa ? 'منابع کافی برای این ساخت‌وساز نداری.' : 'You do not have enough resources for this build.');
      return;
    }
    app.placeBuild(selected.category, selected.id, position);
    app.notify(fa ? `${selected.name} روی سیاره قرار گرفت.` : `${selected.nameEn} placed on your planet.`);
    setSelectedItem(null);
  };

  return (
    <div className="page builds-page">
      <PageHeader title={fa ? 'ساخت‌وسازهای من' : 'My Builds'} onBack={onBack} />

      <section className="builds-summary card">
        <div className="builds-summary-main">
          <div className="builds-summary-orb"><Icon name="globe-2" size={23} /></div>
          <div className="grow">
            <strong>{fa ? 'سیارهٔ شخصی من' : 'My Home Planet'}</strong>
            <p className="tiny muted">{fa ? 'تمام سازه‌ها با انتخاب مستقیم تو ساخته می‌شوند.' : 'Every structure is placed manually by you.'}</p>
          </div>
        </div>
        <div className="builds-summary-stats">
          <div><strong>{num(totalUnits, lang)}</strong><span>{fa ? 'سازه' : 'Builds'}</span></div>
          <div><strong>{num(regionCount, lang)}</strong><span>{fa ? 'منطقه' : 'Regions'}</span></div>
        </div>
        <div className="builds-wallet" aria-label={fa ? 'منابع فعلی' : 'Current resources'}>
          {(['knowledge', 'life', 'energy', 'matter'] as const).map((resource) => (
            <span key={resource}><ResourceIcon id={resource} size={13} /><strong>{num(planet.resources[resource], lang)}</strong></span>
          ))}
        </div>
      </section>

      <section className="builds-category-grid" aria-label={fa ? 'دسته‌بندی ساخت‌وساز' : 'Build categories'}>
        {BUILD_CATEGORIES.map((entry) => (
          <button
            key={entry.id}
            type="button"
            className={category === entry.id ? 'build-category-card active' : 'build-category-card'}
            style={{ '--build-color': entry.color } as React.CSSProperties}
            onClick={() => { setCategory(entry.id); setSelectedItem(null); }}
            aria-pressed={category === entry.id}
          >
            <span className="build-category-icon"><Icon name={entry.icon} size={20} /></span>
            <span className="build-category-copy">
              <strong>{fa ? entry.name : entry.nameEn}</strong>
              <small>{fa ? entry.description : entry.descriptionEn}</small>
            </span>
            <span className="build-category-count">{num(counts[entry.id], lang)}</span>
          </button>
        ))}
      </section>

      <section className="builds-catalog">
        <div className="section-head">
          <h2 className="section-title">{fa ? 'انتخاب سازه' : 'Choose a build'}</h2>
          <span className="tiny muted">{num(items.length, lang)} {fa ? 'گزینه' : 'options'}</span>
        </div>
        <div className="build-item-grid">
          {items.map((item) => {
            const affordable = hasResources(planet.resources, item.cost);
            const active = selectedItem === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={active ? 'build-item-card selected' : 'build-item-card'}
                onClick={() => setSelectedItem(active ? null : item.id)}
                aria-pressed={active}
                style={{ '--build-color': BUILD_CATEGORIES.find((entry) => entry.id === item.category)?.color ?? '#8abfff' } as React.CSSProperties}
              >
                <span className="build-item-top"><span className="build-item-icon"><Icon name={item.icon} size={23} /></span>{active && <Icon name="check-circle-2" size={17} />}</span>
                <strong>{nameOf(item)}</strong>
                <small>{descriptionOf(item)}</small>
                <span className="build-costs">
                  {(['knowledge', 'life', 'energy', 'matter'] as const).map((resource) => (
                    <span className={!affordable ? 'build-cost insufficient' : 'build-cost'} key={resource}>
                      <ResourceIcon id={resource} size={11} />{num(item.cost[resource], lang)}
                    </span>
                  ))}
                </span>
                {!affordable && <span className="build-locked">{fa ? 'منابع ناکافی' : 'Not enough resources'}</span>}
              </button>
            );
          })}
        </div>
      </section>

      <section className="builds-planet-section">
        <div className="section-head">
          <div>
            <h2 className="section-title">{fa ? 'نمای سیاره' : 'Planet view'}</h2>
            <p className="tiny muted">{fa ? 'برای چرخاندن، بزرگ‌نمایی و انتخاب محل ساخت، نمای کامل را باز کن.' : 'Open the full view to rotate, zoom, and choose build locations.'}</p>
          </div>
          {selected && <button type="button" className="link-btn" onClick={() => setSelectedItem(null)}>{fa ? 'لغو انتخاب' : 'Cancel'}</button>}
        </div>
        {selected ? (
          <div className="build-placement-hint" style={{ '--build-color': BUILD_CATEGORIES.find((entry) => entry.id === selected.category)?.color ?? '#8abfff' } as React.CSSProperties}>
            <span><Icon name={selected.icon} size={22} /></span>
            <div><strong>{fa ? selected.name : selected.nameEn}</strong><small>{fa ? 'در نمای کامل، نقطهٔ دلخواهت روی سطح سیاره را لمس کن.' : 'In the full view, tap the location you want on the planet.'}</small></div>
            <Icon name="map-pin" size={18} />
          </div>
        ) : (
          <div className="build-placement-idle">{fa ? 'ساخت‌وسازها و مناطق سیاره حفظ می‌شوند؛ برای مشاهده و چرخاندن سیاره، نمای کامل را باز کن.' : 'Your builds and regions stay here. Open the full view to explore your planet.'}</div>
        )}
        <button type="button" className="btn btn-primary btn-block planet-open-view" onClick={() => setViewerOpen(true)}>
          <Icon name="maximize-2" size={17} />
          {fa ? 'باز کردن نمای تمام‌صفحهٔ سیاره' : 'Open full-screen planet'}
        </button>
      </section>

      {viewerOpen && (
        <div className="planet-fullscreen" role="dialog" aria-modal="true" aria-label={fa ? 'نمای تمام‌صفحهٔ سیاره' : 'Full-screen planet viewer'}>
          <Planet
            evolution={evolutionOf(planet)}
            variant="explorer"
            quality={app.data.prefs.quality}
            motion={app.data.prefs.motion}
            builds={planet.builds}
            seed={planet.seed}
            placementEnabled={!!selected}
            onPlaceBuild={placeAt}
          />
          <div className="planet-fullscreen-top">
            <button type="button" className="planet-viewer-close" onClick={() => setViewerOpen(false)} aria-label={fa ? 'بستن' : 'Close'}>
              <Icon name="x" size={21} />
            </button>
            <div>
              <strong>{fa ? 'سیارهٔ شخصی تو' : 'Your personal planet'}</strong>
              <small>{selected ? (fa ? 'حالت انتخاب محل ساخت فعال است' : 'Build placement is active') : (fa ? 'سیاره را با انگشت بچرخان' : 'Drag to rotate your planet')}</small>
            </div>
          </div>
          <div className="planet-fullscreen-bottom">
            <span>{fa ? 'چرخش: کشیدن یک انگشت' : 'Rotate: drag'}</span>
            <span>{fa ? 'بزرگ‌نمایی: دو انگشت' : 'Zoom: pinch'}</span>
          </div>
        </div>
      )}

      {planet.builds.length > 0 && (
        <section className="builds-regions">
          <div className="section-head"><h2 className="section-title">{fa ? 'مناطق ساخته‌شده' : 'Built regions'}</h2><span className="tiny muted">{num(planet.builds.length, lang)}</span></div>
          {planet.builds.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map((region) => {
            const item = buildItem(region.itemId);
            const cat = BUILD_CATEGORIES.find((entry) => entry.id === region.category);
            return (
              <div className="build-region-row" key={region.id}>
                <span className="build-region-icon" style={{ '--build-color': cat?.color ?? '#8abfff' } as React.CSSProperties}><Icon name={item?.icon ?? 'sparkles'} size={19} /></span>
                <div className="grow"><strong>{item ? nameOf(item) : region.itemId}</strong><small>{cat ? (fa ? cat.name : cat.nameEn) : region.category}</small></div>
                <span className="build-region-units">×{num(region.units, lang)}</span>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
