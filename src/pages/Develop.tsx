import { useEffect, useState } from 'react';
import Planet from '../components/Planet';
import { PageHeader, ResourceIcon } from '../components/Common';
import Icon from '../components/Icon';
import { useApp } from '../state';
import { useT } from '../lib/useT';
import { num } from '../lib/date';
import { hasResources } from '../lib/scoring';
import { BRANCHES, branchEffect, branchLevelName, branchName, checkUpgrade, evolutionOf, MAX_BRANCH_LEVEL, stageOf } from '../lib/game';
import { BUILD_CATEGORIES, BUILD_ITEMS, buildItem, type BuildItemInfo } from '../lib/builds';
import { isLandPosition } from '../lib/planetLand';
import type { BuildCategoryId, BuildItemId, PlanetSeed, SettlerGroupId } from '../types';
import { SYNERGY_RULES } from '../lib/synergies';

export default function Develop({ onBack }: { onBack: () => void }) {
  const app = useApp();
  const { lang } = useT();
  const fa = lang === 'fa';
  const planet = app.data.planet;
  const [category, setCategory] = useState<BuildCategoryId>('plants');
  const [selectedItem, setSelectedItem] = useState<BuildItemId | null>(null);
  const [viewerCategory, setViewerCategory] = useState<BuildCategoryId>('plants');
  const [viewerOpen, setViewerOpen] = useState(false);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [purchaseSelection, setPurchaseSelection] = useState<BuildItemId[]>([]);
  const [pendingPosition, setPendingPosition] = useState<PlanetSeed | null>(null);
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>(null);
  const [movingRegionId, setMovingRegionId] = useState<string | null>(null);

  useEffect(() => {
    if (!viewerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
          setViewerOpen(false);
          setInventoryOpen(false);
          setSelectedItem(null);
          setSelectedRegionId(null);
          setMovingRegionId(null);
          setPendingPosition(null);
        }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [viewerOpen]);
  const items = BUILD_ITEMS.filter((item) => item.category === category);
  const selected = selectedItem ? buildItem(selectedItem) : undefined;
  const selectedRegion = selectedRegionId ? planet.builds.find((region) => region.id === selectedRegionId) ?? null : null;
  const placementActive = !!selected || !!movingRegionId;
  const pendingIsLand = pendingPosition ? isLandPosition(pendingPosition) : false;
  const viewerItems = BUILD_ITEMS.filter((item) => item.category === viewerCategory && (planet.purchasedBuilds[item.id] ?? 0) > 0);
  const viewerInventoryCount = viewerItems.reduce((sum, item) => sum + (planet.purchasedBuilds[item.id] ?? 0), 0);
  const counts = BUILD_CATEGORIES.reduce((result, entry) => {
    result[entry.id] = BUILD_ITEMS
      .filter((item) => item.category === entry.id)
      .reduce((sum, item) => sum + (planet.purchasedBuilds[item.id] ?? 0), 0);
    return result;
  }, {} as Record<BuildCategoryId, number>);

  const nameOf = (item: BuildItemInfo) => fa ? item.name : item.nameEn;
  const descriptionOf = (item: BuildItemInfo) => fa ? item.description : item.descriptionEn;
  const settlerNames: Record<SettlerGroupId, string> = {
    'forest-guardians': fa ? 'نگهبان‌های جنگل' : 'Forest guardians',
    'star-readers': fa ? 'ستاره‌خوان‌ها' : 'Star readers',
    explorers: fa ? 'کاوشگرها' : 'Explorers',
  };
  const requestLabel = (request: { kind: string; category: string; target: number }) => {
    if (request.kind === 'minutes') return fa ? `فعالیت ${request.category === 'learn' ? 'مطالعه' : 'سلامت'} · ${num(request.target, lang)} دقیقه` : `${request.category} · ${request.target} minutes`;
    if (request.kind === 'lesson') return fa ? 'تکمیل یک درس نجوم' : 'Complete an astronomy lesson';
    const categoryNames: Record<string, string> = {
      environment: 'محیط‌زیست', health: 'سلامت', kindness: 'مهربانی',
      responsibility: 'مسئولیت‌پذیری', art: 'هنر و خلاقیت', learn: 'فعالیت آموزشی',
    };
    return fa ? `یک فعالیت: ${categoryNames[request.category] ?? request.category}` : `One activity: ${request.category}`;
  };

  const placeAt = (position: PlanetSeed) => {
    if (!placementActive) return;
    setPendingPosition(position);
  };

  const confirmPlacement = () => {
    if (!pendingPosition) return;
    if (!pendingIsLand) {
      app.notify(fa ? 'این نقطه روی خشکی مجاز نیست؛ محل دیگری انتخاب کن.' : 'This point is outside the allowed land area. Choose another location.');
      return;
    }
    if (movingRegionId) {
      app.moveBuild(movingRegionId, pendingPosition);
      app.notify(fa ? 'سازه به محل جدید منتقل شد.' : 'Structure moved to its new location.');
      setMovingRegionId(null);
      setSelectedRegionId(null);
      setPendingPosition(null);
      return;
    }
    if (!selected || (planet.purchasedBuilds[selected.id] ?? 0) < 1) return;
    app.placeBuild(selected.category, selected.id, pendingPosition);
    app.notify(fa ? selected.name + ' روی سیاره قرار گرفت.' : selected.nameEn + ' placed on the planet.');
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
        <button type="button" className="btn btn-primary btn-block planet-open-view" onClick={() => { setInventoryOpen(false); setViewerOpen(true); }}>
        <Icon name="maximize-2" size={17} />
        {fa ? 'اضافه کردن سازه‌ها' : 'Add structures'}
        </button>
      </div>

      <section className="discovery-journal card">
        <div className="section-head">
          <h2 className="section-title">{fa ? 'دفتر کشف‌ها' : 'Discovery journal'}</h2>
          <span className="tiny muted">{num(planet.discoveries?.length ?? 0, lang)}</span>
        </div>
        {planet.discoveries?.length ? (
          <div className="discovery-journal-list">
            {planet.discoveries.map((discovery) => {
              const rule = SYNERGY_RULES.find((entry) => entry.id === discovery.synergyId);
              return (
                <div className="discovery-journal-entry" key={discovery.synergyId}>
                  <span className="discovery-journal-icon"><Icon name="sparkles" size={15} /></span>
                  <div className="grow">
                    <strong>{rule?.titleFa ?? discovery.synergyId}</strong>
                    <small>{fa ? 'پیوند تازه‌ای میان دو سازه' : 'A new bond between two structures'}</small>
                  </div>
                  <Icon name="check-circle-2" size={16} />
                </div>
              );
            })}
          </div>
        ) : (
          <p className="discovery-journal-empty">
            {fa ? 'هنوز پیوند تازه‌ای کشف نکرده‌ای. با نزدیک‌کردن سازه‌های هماهنگ، نخستین کشفت را ثبت کن.' : 'No discoveries yet. Bring compatible structures together to record your first discovery.'}
          </p>
        )}
      </section>

      <section className="development-panel card">
        <div className="development-panel-head">
          <div className="development-progress-ring" style={{ '--progress-angle': (evolutionOf(planet) * 360) + 'deg' } as React.CSSProperties}>
            <span>{Math.round(evolutionOf(planet) * 100)}<small>%</small></span>
          </div>
          <div className="grow">
            <strong>{fa ? 'رشد تمدن' : 'Civilization growth'}</strong>
            <small className="development-panel-caption">{fa ? 'کل سیاره خودکار آبادتر می‌شود' : 'The whole planet becomes more developed automatically.'}</small>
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
                  {fa ? 'پیشرفت بده' : 'Make progress'}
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

      {(planet.discoveries?.length || Object.keys(planet.settlers ?? {}).length || planet.starTree) ? (
        <section className="card living-world-panel">
          <div className="section-head">
            <h2 className="section-title">{fa ? 'زندگی روی سیاره' : 'Life on your planet'}</h2>
            {planet.starTree && <span className="living-world-badge">{fa ? 'درخت ستاره' : 'Star tree'}</span>}
          </div>
          {planet.starTree && (
            <p className="living-world-tree">
              {fa ? `درخت ستاره پیوند نگهبان‌ها و ستاره‌خوان‌ها را جشن می‌گیرد · ${num(planet.starTree.fruitCount, lang)} میوهٔ نورانی` : `The Star Tree celebrates the guardians and star readers · ${planet.starTree.fruitCount} luminous fruits`}
            </p>
          )}
          {Object.entries(planet.settlers ?? {}).map(([groupId, settler]) => {
            if (!settler) return null;
            const current = settler.requests.find((request) => !request.completedAt);
            const completed = settler.requests.filter((request) => !!request.completedAt).length;
            return (
              <div className="living-world-settler" key={groupId}>
                <div className="living-world-settler-head">
                  <strong>{settlerNames[groupId as SettlerGroupId] ?? groupId}</strong>
                  <span>{num(completed, lang)}/3</span>
                </div>
                <div className="living-world-progress"><span style={{ width: `${completed / 3 * 100}%` }} /></div>
                <p>{current ? requestLabel(current) : (fa ? 'همهٔ درخواست‌ها کامل شد.' : 'All requests completed.')}</p>
              </div>
            );
          })}
        </section>
      ) : null}

      <section className="builds-category-grid" aria-label={fa ? 'دسته‌بندی سازه' : 'Build categories'}>
        {BUILD_CATEGORIES.map((entry) => (
          <button
            key={entry.id}
            type="button"
            className={category === entry.id ? 'build-category-card active' : 'build-category-card'}
            style={{ '--build-color': entry.color } as React.CSSProperties}
            onClick={() => setCategory(entry.id)}
            aria-pressed={category === entry.id}
          >
            <span className="build-category-icon"><Icon name={entry.icon} size={20} /></span>
            <span className="build-category-copy">
              <strong>{fa ? entry.name : entry.nameEn}</strong>
            </span>
            <span className="build-category-count">{num(counts[entry.id], lang)}</span>
          </button>
        ))}
      </section>

      <section className="builds-catalog builds-category-details">
        <div className="section-head">
          <h2 className="section-title">{fa ? BUILD_CATEGORIES.find((entry) => entry.id === category)?.name : BUILD_CATEGORIES.find((entry) => entry.id === category)?.nameEn}</h2>
        </div>
        <div className="build-item-grid">
          {items.map((item) => {
            const affordable = hasResources(planet.resources, item.cost);
            const queued = purchaseSelection.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                className={queued ? 'build-item-card purchase-selected' : 'build-item-card'}
                onClick={() => {
                  if (!affordable) {
                    app.notify(fa ? 'منابع کافی برای خرید این سازه نداری.' : 'Not enough resources to purchase this build.');
                    return;
                  }
                  setPurchaseSelection((current) => current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id]);
                }}
                aria-pressed={queued}
                style={{ '--build-color': BUILD_CATEGORIES.find((entry) => entry.id === item.category)?.color ?? '#8abfff' } as React.CSSProperties}
              >
                <span className="build-item-top"><span className="build-item-icon"><Icon name={item.icon} size={23} /></span>{queued && <Icon name="check-circle-2" size={17} />}</span>
                <strong>{nameOf(item)}</strong>
                <small>{descriptionOf(item)}</small>
                <span className="build-costs">
                  {(['knowledge', 'life', 'energy', 'matter'] as const).map((resource) => (
                    <span className={!affordable ? 'build-cost insufficient' : 'build-cost'} key={resource}>
                      <ResourceIcon id={resource} size={11} />{num(item.cost[resource], lang)}
                    </span>
                  ))}
                </span>
                <span className="build-buy-label">{queued ? (fa ? '✓ انتخاب برای خرید' : '✓ Selected to buy') : (affordable ? (fa ? 'انتخاب برای خرید' : 'Select to buy') : (fa ? 'منابع ناکافی' : 'Not enough resources'))}</span>
              </button>
            );
          })}
        </div>
        {purchaseSelection.length > 0 && <button type="button" className="btn btn-primary btn-block" onClick={purchaseSelected}>
          <Icon name="shopping-cart" size={16} />{fa ? `تأیید خرید ${num(purchaseSelection.length, lang)} مورد` : `Confirm purchase (${purchaseSelection.length})`}
        </button>}
      </section>

      {viewerOpen && (
        <div className={`planet-fullscreen${inventoryOpen ? ' inventory-open' : ''}${placementActive ? ' is-placement-active' : ''}`} role="dialog" aria-modal="true" aria-label={fa ? 'نمای کامل سیاره و سازه‌ها' : 'Full planet and structures'}>
          <Planet
            evolution={evolutionOf(planet)}
            variant="explorer"
            dev={planet.dev}
            quality={app.data.prefs.quality}
            motion={app.data.prefs.motion}
            builds={planet.builds}
            settlers={planet.settlers}
            starTree={planet.starTree}
            discoveryKey={planet.discoveries?.length ? `${planet.discoveries[planet.discoveries.length - 1].synergyId}:${planet.discoveries[planet.discoveries.length - 1].discoveredAt}` : undefined}
            seed={planet.seed}
            placementEnabled={placementActive}
            previewPosition={pendingPosition}
            onPlaceBuild={placeAt}
            onPickBuild={(regionId) => {
              const region = planet.builds.find((entry) => entry.id === regionId);
              if (!region) return;
              setViewerCategory(region.category);
              setInventoryOpen(true);
              setSelectedRegionId(regionId);
              setSelectedItem(null);
              setMovingRegionId(null);
              setPendingPosition(null);
            }}
          />
          <div className="planet-fullscreen-top">
            <button type="button" className="planet-viewer-close" onClick={() => { setViewerOpen(false); setInventoryOpen(false); setSelectedItem(null); setSelectedRegionId(null); setMovingRegionId(null); setPendingPosition(null); }} aria-label={fa ? 'بستن' : 'Close'}><Icon name="x" size={21} /></button>
            <div><strong>{fa ? 'سیارهٔ شخصی تو' : 'Your personal planet'}</strong></div>
          </div>
          <div className="planet-build-manager">
            <div className="planet-build-categories" aria-label={fa ? 'شاخه‌های سازه' : 'Structure branches'}>
              {BUILD_CATEGORIES.map((entry) => {
                const owned = BUILD_ITEMS.filter((item) => item.category === entry.id).reduce((sum, item) => sum + (planet.purchasedBuilds[item.id] ?? 0), 0);
                return <button key={entry.id} type="button" className={viewerCategory === entry.id ? 'planet-build-category active' : 'planet-build-category'} style={{ '--build-color': entry.color } as React.CSSProperties} onClick={() => { const sameCategory = viewerCategory === entry.id; setViewerCategory(entry.id); setInventoryOpen(sameCategory ? (open) => !open : true); setSelectedItem(null); setSelectedRegionId(null); setMovingRegionId(null); setPendingPosition(null); }} aria-expanded={inventoryOpen && viewerCategory === entry.id}>
                  <Icon name={entry.icon} size={18} /><strong>{fa ? entry.name : entry.nameEn}</strong><small>{num(owned, lang)}</small>
                </button>;
              })}
            </div>
            {inventoryOpen && <section className="planet-build-drawer" key={viewerCategory}>
              <div className="planet-build-drawer-head">
                <strong>{fa ? BUILD_CATEGORIES.find((entry) => entry.id === viewerCategory)?.name : BUILD_CATEGORIES.find((entry) => entry.id === viewerCategory)?.nameEn}</strong>
                <span>{fa ? num(viewerInventoryCount, lang) + ' سازه در موجودی' : viewerInventoryCount + ' available'}</span>
              </div>
              {viewerItems.length > 0 ? <div className="planet-build-inventory">
                {viewerItems.map((item) => {
                  const owned = planet.purchasedBuilds[item.id] ?? 0, active = selectedItem === item.id;
                  return <button type="button" key={item.id} className={active ? 'planet-build-inventory-item active' : 'planet-build-inventory-item'} style={{ '--build-color': BUILD_CATEGORIES.find((entry) => entry.id === item.category)?.color ?? '#8abfff' } as React.CSSProperties} onClick={() => { setSelectedItem(active ? null : item.id); setInventoryOpen(false); setSelectedRegionId(null); setMovingRegionId(null); setPendingPosition(null); }} aria-pressed={active}>
                    <Icon name={item.icon} size={17} /><span>{nameOf(item)}</span><b>×{num(owned, lang)}</b>
                  </button>;
                })}
              </div> : <p className="planet-build-empty">{fa ? 'هنوز سازه‌ای از این شاخه نخریده‌ای. از صفحهٔ توسعهٔ سیاره خرید کن.' : 'No structures from this branch yet. Purchase them in Planet Development.'}</p>}
              {selectedRegion && !movingRegionId && (
                <div className="planet-build-placement planet-build-region-actions">
                  <div className="planet-build-placement-copy">
                    <strong>{fa ? 'سازهٔ انتخاب‌شده: ' + (buildItem(selectedRegion.itemId)?.name ?? selectedRegion.itemId) : 'Selected: ' + (buildItem(selectedRegion.itemId)?.nameEn ?? selectedRegion.itemId)}</strong>
                    <small>{fa ? num(selectedRegion.units, lang) + ' واحد؛ جابه‌جایی یا برداشتن سازه' : num(selectedRegion.units, lang) + ' units; move or remove this region'}</small>
                  </div>
                  <button type="button" className="planet-build-action" onClick={() => { setMovingRegionId(selectedRegion.id); setPendingPosition(null); }}>{fa ? 'جابه‌جایی' : 'Move'}</button>
                  <button type="button" className="planet-build-action danger" onClick={() => {
                    const confirmed = window.confirm(fa ? 'این منطقه برداشته شود و همهٔ واحدهای آن به موجودی برگردند؟' : 'Remove this region and return all of its units to inventory?');
                    if (!confirmed) return;
                    app.removeBuild(selectedRegion.id);
                    setSelectedRegionId(null);
                    setMovingRegionId(null);
                    setPendingPosition(null);
                    app.notify(fa ? 'همهٔ واحدهای سازه به موجودی برگشتند.' : 'All structure units were returned to inventory.');
                  }}>{fa ? 'برداشتن' : 'Remove'}</button>
                </div>
              )}
              {movingRegionId && selectedRegion && (
                <div className="planet-build-placement">
                  <div className="planet-build-placement-copy">
                    <strong>{fa ? 'جابه‌جایی سازه' : 'Move structure'}</strong>
                    <small>{fa ? 'روی نقطهٔ خشکی جدید ضربه بزن.' : 'Tap a new land location.'}</small>
                  </div>
                  <button type="button" className="planet-build-cancel" onClick={() => { setMovingRegionId(null); setSelectedRegionId(null); setPendingPosition(null); }}>{fa ? 'لغو' : 'Cancel'}</button>
                </div>
              )}
              {selected && <div className="planet-build-placement">
                <div className="planet-build-placement-copy">
                  <strong>{fa ? 'انتخاب‌شده: ' + nameOf(selected) : 'Selected: ' + nameOf(selected)}</strong>
                  <small>{fa ? 'برای انتخاب نقطه، روی محل دلخواه سطح سیاره ضربه بزن.' : 'Tap any point on the planet surface to choose its location.'}</small>
                </div>
                <button type="button" className="planet-build-cancel" onClick={() => { setSelectedItem(null); setPendingPosition(null); }}>{fa ? 'لغو' : 'Cancel'}</button>
              </div>}
            </section>}
          <div className="planet-fullscreen-bottom">
            <span>{fa ? 'چرخش: کشیدن · بزرگ‌نمایی: دو انگشت' : 'Drag to rotate · Pinch to zoom'}</span>
            {placementActive && <span>{pendingPosition
              ? (pendingIsLand ? (fa ? 'محل مجاز روی خشکی انتخاب شد' : 'Valid land location selected') : (fa ? 'این نقطه مجاز نیست؛ نشانگر قرمز است' : 'Invalid location; the marker is red'))
              : (movingRegionId ? (fa ? 'برای جابه‌جایی، روی خشکی ضربه بزن' : 'Tap land to move the structure') : (fa ? 'برای ساخت، روی خشکی ضربه بزن' : 'Tap land to place the structure'))}</span>}
            {placementActive && pendingPosition && <button type="button" className="btn btn-primary btn-sm" disabled={!pendingIsLand} onClick={confirmPlacement}><Icon name="check" size={15} />{movingRegionId ? (fa ? 'تأیید جابه‌جایی' : 'Confirm move') : (fa ? 'قرار دادن سازه' : 'Place structure')}</button>}
          </div>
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
