import { useEffect, useMemo, useState } from 'react';
import Planet from '../components/Planet';
import { PageHeader, ResourceIcon } from '../components/Common';
import Icon from '../components/Icon';
import { useApp } from '../state';
import { useT } from '../lib/useT';
import { num } from '../lib/date';
import { hasResources } from '../lib/scoring';
import { BRANCHES, branchEffect, branchLevelName, branchName, checkUpgrade, evolutionOf, MAX_BRANCH_LEVEL, stageOf } from '../lib/game';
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
  const [showDetails, setShowDetails] = useState(false);
  const [purchaseSelection, setPurchaseSelection] = useState<BuildItemId[]>([]);
  const [pendingPosition, setPendingPosition] = useState<PlanetSeed | null>(null);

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

  const nameOf = (item: BuildItemInfo) => fa ? item.name : item.nameEn;
  const descriptionOf = (item: BuildItemInfo) => fa ? item.description : item.descriptionEn;

  const placeAt = (position: PlanetSeed) => {
    if (!selected || (planet.purchasedBuilds[selected.id] ?? 0) < 1) return;
    setPendingPosition(position);
  };

  const confirmPlacement = () => {
    if (!selected || !pendingPosition || (planet.purchasedBuilds[selected.id] ?? 0) < 1) return;
    app.placeBuild(selected.category, selected.id, pendingPosition);
    app.notify(fa ? `${selected.name} ساخته شد.` : `${selected.nameEn} placed.`);
    setPendingPosition(null);
    setSelectedItem(null);
  };

  const purchaseSelected = () => {
    const remaining = { ...planet.resources };
    const affordable: BuildItemId[] = [];
    for (const id of purchaseSelection) {
      const item = buildItem(id);
      if (!item || !hasResources(remaining, item.cost)) continue;
      affordable.push(id);
      (['knowledge', 'life', 'energy', 'matter'] as const).forEach((resource) => {
        remaining[resource] -= item.cost[resource];
      });
    }
    if (!affordable.length) {
      app.notify(fa ? 'برای موارد انتخاب‌شده منابع کافی نداری.' : 'Not enough resources for the selected builds.');
      return;
    }
    affordable.forEach((id) => app.purchaseBuild(id));
    setPurchaseSelection([]);
    app.notify(fa ? `${num(affordable.length, lang)} سازه به موجودی اضافه شد.` : `${affordable.length} builds added to inventory.`);
  };

  return (
    <div className="page builds-page">
      <PageHeader title={fa ? 'توسعهٔ سیاره' : 'Planet Development'} onBack={onBack} />

      <div className="planet-actions-top">
        <button type="button" className="btn btn-primary btn-block planet-open-view" onClick={() => setViewerOpen(true)}>
        <Icon name="maximize-2" size={17} />
        {fa ? 'اضافه کردن سازه‌ها' : 'Add structures'}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => app.replaceAll({ ...app.data, planet: { ...planet, seed: [Math.random() * 31, Math.random() * 31, Math.random() * 31] } })}>
          <Icon name="shuffle" size={15} />{fa ? 'سیارهٔ تصادفی جدید' : 'Randomize planet'}
        </button>
      </div>

      <section className="development-panel card">
        <div className="development-panel-head">
          <div className="development-progress-ring" style={{ '--progress-angle': (evolutionOf(planet) * 360) + 'deg' } as React.CSSProperties}>
            <span>{Math.round(evolutionOf(planet) * 100)}<small>%</small></span>
          </div>
          <div className="grow">
            <strong>{fa ? 'توسعهٔ سیاره' : 'Planet development'}</strong>
            <div className="development-resources">
              {(['knowledge', 'life', 'energy', 'matter'] as const).map((resource) => (
                <span key={resource}><ResourceIcon id={resource} size={12} />{num(planet.resources[resource], lang)}</span>
              ))}
            </div>
          </div>
          <button type="button" className="development-more" onClick={() => setShowDetails((value) => !value)} aria-expanded={showDetails}>
            {fa ? (showDetails ? 'کمتر' : 'بیشتر') : (showDetails ? 'Less' : 'More')}
            <Icon name={showDetails ? 'chevron-up' : 'chevron-down'} size={14} />
          </button>
        </div>

        <div className="development-branches">
          {BRANCHES.map((entry) => {
            const level = planet.dev[entry.id];
            const upgrade = checkUpgrade(planet, entry.id, stageOf(planet).stage.index, lang);
            const progress = Math.min(100, Math.round((level / MAX_BRANCH_LEVEL) * 100));
            return (
              <div className="development-branch" key={entry.id} style={{ '--branch-color': entry.color } as React.CSSProperties}>
                <span className="development-branch-icon"><Icon name={entry.iconName} size={18} /></span>
                <div className="development-branch-main">
                  <div className="development-branch-title"><strong>{branchName(entry.id, lang)}</strong><small>{num(level, lang)}/{num(MAX_BRANCH_LEVEL, lang)}</small></div>
                  <div className="development-progress-track"><span style={{ width: progress + '%' }} /></div>
                </div>
                <button type="button" className="development-upgrade" disabled={!upgrade.ok} onClick={() => app.upgradeBranch(entry.id)} aria-label={(fa ? 'ارتقای ' : 'Upgrade ') + branchName(entry.id, lang)}>
                  <Icon name="plus" size={16} />
                  {fa ? 'ارتقا' : 'Upgrade'}
                </button>
                {showDetails && (
                  <div className="development-branch-details">
                    <strong>{level > 0 ? branchLevelName(entry.id, level - 1, lang) : (fa ? 'هنوز شروع نشده' : 'Not started')}</strong>
                    <span>{level > 0 ? branchEffect(entry.id, level - 1, lang) : (fa ? 'با ارتقای این شاخه آغاز کن.' : 'Upgrade this branch to begin.')}</span>
                    {!upgrade.ok && <small>{upgrade.reason}</small>}
                  </div>
                )}
              </div>
            );
          })}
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
            const owned = planet.purchasedBuilds[item.id] ?? 0;
            return (
              <button
                key={item.id}
                type="button"
                className={active ? 'build-item-card selected' : purchaseSelection.includes(item.id) ? 'build-item-card purchase-selected' : 'build-item-card'}
                onClick={() => {
                  const owned = planet.purchasedBuilds[item.id] ?? 0;
                  if (owned > 0) {
                    setSelectedItem(active ? null : item.id);
                    setPendingPosition(null);
                    return;
                  }
                  if (!affordable) {
                    app.notify(fa ? 'منابع کافی برای خرید این سازه نداری.' : 'Not enough resources to purchase this build.');
                    return;
                  }
                  setPurchaseSelection((current) => current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id]);
                }}
                aria-pressed={active}
                style={{ '--build-color': BUILD_CATEGORIES.find((entry) => entry.id === item.category)?.color ?? '#8abfff' } as React.CSSProperties}
              >
                <span className="build-item-top"><span className="build-item-icon"><Icon name={item.icon} size={23} /></span>{(active || purchaseSelection.includes(item.id)) && <Icon name="check-circle-2" size={17} />}</span>
                <strong>{nameOf(item)}</strong>
                <small>{descriptionOf(item)}</small>
                <span className="build-costs">
                  {(['knowledge', 'life', 'energy', 'matter'] as const).map((resource) => (
                    <span className={!affordable ? 'build-cost insufficient' : 'build-cost'} key={resource}>
                      <ResourceIcon id={resource} size={11} />{num(item.cost[resource], lang)}
                    </span>
                  ))}
                </span>
                {owned > 0 ? <span className="build-owned">{fa ? `موجودی ×${num(owned, lang)} · انتخاب برای ساخت` : `Owned ×${owned} · Select to place`}</span> : <span className="build-buy-label">{purchaseSelection.includes(item.id) ? (fa ? '✓ انتخاب برای خرید' : '✓ Selected to buy') : (affordable ? (fa ? 'انتخاب برای خرید' : 'Select to buy') : (fa ? 'منابع ناکافی' : 'Not enough resources'))}</span>}
              </button>
            );
          })}
        </div>
        {purchaseSelection.length > 0 && <button type="button" className="btn btn-primary btn-block" onClick={purchaseSelected}>
          <Icon name="shopping-cart" size={16} />{fa ? `تأیید خرید ${num(purchaseSelection.length, lang)} مورد` : `Confirm purchase (${purchaseSelection.length})`}
        </button>}
      </section>

      <section className="build-inventory-section card">
        <div className="section-head">
          <h2 className="section-title">{fa ? 'بویلدهای خریداری‌شده' : 'Purchased builds'}</h2>
          <span className="tiny muted">{num(Object.values(planet.purchasedBuilds).reduce((sum, count) => sum + (count ?? 0), 0), lang)}</span>
        </div>
        <div className="build-inventory-list">
          {BUILD_ITEMS.filter((item) => (planet.purchasedBuilds[item.id] ?? 0) > 0).map((item) => {
            const active = selectedItem === item.id;
            const owned = planet.purchasedBuilds[item.id] ?? 0;
            return <button type="button" key={item.id} className={active ? 'build-inventory-chip active' : 'build-inventory-chip'} onClick={() => setSelectedItem(active ? null : item.id)} aria-pressed={active}>
              <Icon name={item.icon} size={16} /><span>{nameOf(item)}</span><b>×{num(owned, lang)}</b>
            </button>;
          })}
          {Object.values(planet.purchasedBuilds).every((count) => !count) && <p className="build-placement-idle">{fa ? 'هنوز بویلدی نخریده‌ای. از فهرست بالا خرید کن.' : 'No builds purchased yet. Buy one from the catalog above.'}</p>}
        </div>
      </section>

      <section className="builds-planet-section">
        <div className="section-head">
          <div>
            <h2 className="section-title">{fa ? 'اضافه کردن بویلدها به سیاره' : 'Add builds to planet'}</h2>
            <p className="tiny muted">{fa ? 'اول بویلد را بخر؛ سپس از گزینه‌های خریداری‌شده انتخابش کن و روی سیاره قرار بده.' : 'Buy a build first, select it from your inventory, then place it on the planet.'}</p>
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
            previewPosition={pendingPosition}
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
          <div className="planet-viewer-categories">
            {BUILD_CATEGORIES.map((entry) => <button key={entry.id} type="button" className={category === entry.id ? 'planet-viewer-category active' : 'planet-viewer-category'} style={{ '--build-color': entry.color } as React.CSSProperties} onClick={() => setCategory(entry.id)}>
              <Icon name={entry.icon} size={16} /><span>{fa ? entry.name : entry.nameEn}</span>
            </button>)}
          </div>
          <div className="planet-viewer-drawer">
            <div className="planet-viewer-drawer-items">
              {BUILD_ITEMS.filter((item) => item.category === category && (planet.purchasedBuilds[item.id] ?? 0) > 0).map((item) => <button key={item.id} type="button" className={selectedItem === item.id ? 'planet-viewer-build active' : 'planet-viewer-build'} onClick={() => { setSelectedItem(item.id); setPendingPosition(null); }}>
                <Icon name={item.icon} size={17} /><span>{fa ? item.name : item.nameEn}</span><b>×{num(planet.purchasedBuilds[item.id] ?? 0, lang)}</b>
              </button>)}
              {BUILD_ITEMS.every((item) => item.category !== category || (planet.purchasedBuilds[item.id] ?? 0) < 1) && <span className="planet-viewer-empty">{fa ? 'از این دسته هنوز سازه‌ای نخریده‌ای.' : 'No purchased builds in this category yet.'}</span>}
            </div>
            {selected && <div className="planet-viewer-confirm-row">
              <span>{pendingPosition ? (fa ? 'محل انتخاب شد؛ ساخت را تأیید کن.' : 'Location selected. Confirm placement.') : (fa ? 'سازه را انتخاب کن و محلش را روی سیاره لمس کن.' : 'Choose a build, then tap a location on the planet.')}</span>
              {pendingPosition && <button type="button" className="btn btn-primary btn-sm" onClick={confirmPlacement}><Icon name="check" size={15} />{fa ? 'تأیید ساخت' : 'Confirm'}</button>}
            </div>}
          </div>
          <div className="planet-fullscreen-bottom">
            <span>{fa ? 'چرخش: کشیدن · بزرگ‌نمایی: دو انگشت' : 'Drag to rotate · Pinch to zoom'}</span>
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
