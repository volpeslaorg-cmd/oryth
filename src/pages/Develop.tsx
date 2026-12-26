import { useMemo, useState } from 'react';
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
            <span className="build-category-icon">{entry.icon}</span>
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
                <span className="build-item-top"><span className="build-item-icon">{item.icon}</span>{active && <Icon name="check-circle-2" size={17} />}</span>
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
            <h2 className="section-title">{fa ? 'محل ساخت روی سیاره' : 'Place on your planet'}</h2>
            <p className="tiny muted">{fa ? 'سیاره را بچرخان و نقطهٔ دلخواهت را لمس کن.' : 'Rotate the planet and tap the exact location you want.'}</p>
          </div>
          {selected && <button type="button" className="link-btn" onClick={() => setSelectedItem(null)}>{fa ? 'لغو انتخاب' : 'Cancel'}</button>}
        </div>
        {selected ? (
          <div className="build-placement-hint" style={{ '--build-color': BUILD_CATEGORIES.find((entry) => entry.id === selected.category)?.color ?? '#8abfff' } as React.CSSProperties}>
            <span>{selected.icon}</span>
            <div><strong>{fa ? selected.name : selected.nameEn}</strong><small>{fa ? 'حالا روی نقطهٔ موردنظرت در سطح سیاره بزن.' : 'Now tap a location on the planet surface.'}</small></div>
            <Icon name="map-pin" size={18} />
          </div>
        ) : (
          <div className="build-placement-idle">{fa ? 'برای فعال‌شدن حالت ساخت، ابتدا یک سازه انتخاب کن.' : 'Choose a build above to activate placement mode.'}</div>
        )}
        <div className={selected ? 'builds-planet-frame placing' : 'builds-planet-frame'}>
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
          <div className="builds-planet-caption"><span><i />{fa ? 'سیارهٔ زندهٔ تو' : 'Your personal planet'}</span><small>{fa ? 'چرخش: کشیدن · بزرگ‌نمایی: دو انگشت' : 'Rotate: drag · Zoom: pinch'}</small></div>
        </div>
      </section>

      {planet.builds.length > 0 && (
        <section className="builds-regions">
          <div className="section-head"><h2 className="section-title">{fa ? 'مناطق ساخته‌شده' : 'Built regions'}</h2><span className="tiny muted">{num(planet.builds.length, lang)}</span></div>
          {planet.builds.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map((region) => {
            const item = buildItem(region.itemId);
            const cat = BUILD_CATEGORIES.find((entry) => entry.id === region.category);
            return (
              <div className="build-region-row" key={region.id}>
                <span className="build-region-icon" style={{ '--build-color': cat?.color ?? '#8abfff' } as React.CSSProperties}>{item?.icon ?? '✦'}</span>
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
