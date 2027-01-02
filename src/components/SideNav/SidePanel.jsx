import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import {
  Calendar,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  HeartHandshake,
  Home,
  LogOut,
  MoreHorizontal,
  Network,
  Pin,
  Plus,
  Search,
  Server,
  Settings,
  ShoppingBag,
  Sparkles,
  Star,
  Tablet,
  Users
} from 'lucide-react';
import { useFamily } from '../../context/FamilyContext';
import {
  canManageFamily,
  isChildProfile,
  isPetProfile,
  isWallProfile
} from '../../constants/roles';
import { useNavigationTabs } from '../../hooks/useNavigationTabs';
import { useNavigationFavorites } from '../../hooks/useNavigationFavorites';
import { useViewportScrollLock } from '../../hooks/useViewportScrollLock';
import { PRODUCT_NAME } from '../../../shared/brand.js';
import LanguageSwitcher from '../LanguageSwitcher';
import ProfileAvatar from './ProfileAvatar';

const CLOSE_ANIMATION_MS = 190;
const QUICK_ADD_TYPES = [
  { type: 'event', icon: Calendar, area: 'calendar' },
  { type: 'task', icon: CheckSquare, area: 'tasks' },
  { type: 'shopping', icon: ShoppingBag, area: 'shopping' },
  { type: 'note', icon: Pin, area: 'board' }
];

/**
 * The opened navigation. On wide screens it grows out of the rail, on phones
 * it slides in from the header's menu button. Areas and favorites come from
 * the same hooks as the rail, so both always match.
 */
export default function SidePanel({
  isOpen,
  onClose,
  onOpenFamilyTree,
  onOpenTheme,
  onOpenServerConfig,
  onLogout,
  onOpenFamilySettings,
  showPlanningLocations = false,
  activeHousehold,
  onSelectHousehold,
  showTabletMode = false,
  isTabletModeActive = false,
  onToggleTabletMode
}) {
  const { t } = useTranslation('chrome');
  const {
    activeTab,
    setActiveTab,
    activeMember,
    setIsProfileModalOpen,
    setIsQuickAddOpen,
    setQuickAddDefaultType
  } = useFamily();
  const { visibleTabs } = useNavigationTabs();
  const { favoriteIds, toggleFavorite, maxFavorites } = useNavigationFavorites(visibleTabs);
  const panelRef = useRef(null);
  const [isMounted, setIsMounted] = useState(isOpen);
  const [query, setQuery] = useState('');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Stay mounted for the short closing animation.
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setIsSettingsOpen(false);
      setIsMounted(true);
      return undefined;
    }
    const timer = window.setTimeout(() => setIsMounted(false), CLOSE_ANIMATION_MS);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOnEscape = event => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [isOpen, onClose]);

  // Focus the panel itself: focusing the search field would open the
  // on-screen keyboard on every tablet.
  useEffect(() => {
    if (!isOpen || !isMounted) return undefined;
    const previous = document.activeElement;
    panelRef.current?.focus({ preventScroll: true });
    return () => {
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, [isOpen, isMounted]);

  // overflow:hidden alone leaks scroll events through to the page in iOS Safari.
  useViewportScrollLock(isOpen);

  if (!isOpen && !isMounted) return null;

  const keepFocusInside = event => {
    if (event.key !== 'Tab') return;
    const items = [...panelRef.current.querySelectorAll('button, input, summary')]
      .filter(item => item.offsetParent !== null);
    const first = items[0];
    const last = items[items.length - 1];
    const current = document.activeElement;
    if (event.shiftKey && (current === first || current === panelRef.current)) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && current === last) {
      event.preventDefault();
      first?.focus();
    }
  };

  // Actions close the panel first, then hand off to their own overlay.
  const run = (handler, ...args) => () => {
    onClose();
    handler?.(...args);
  };

  const isAdult =
    !isChildProfile(activeMember) &&
    !isPetProfile(activeMember) &&
    !isWallProfile(activeMember);
  const quickAddTypes = isAdult
    ? QUICK_ADD_TYPES.filter(({ area }) => visibleTabs.some(tab => tab.id === area))
    : [];
  const areaQuickAdd =
    quickAddTypes.find(({ area }) => area === activeTab) || quickAddTypes[0];
  const openQuickAdd = type => {
    setQuickAddDefaultType(type);
    setIsQuickAddOpen(true);
  };

  const actions = [
    onOpenFamilySettings && {
      id: 'family',
      icon: Settings,
      label: t('header.manageFamily'),
      onSelect: onOpenFamilySettings
    },
    showTabletMode && {
      id: 'tablet',
      icon: Tablet,
      label: t(isTabletModeActive ? 'header.tabletMode.exit' : 'header.tabletMode.enter'),
      onSelect: onToggleTabletMode,
      isActive: isTabletModeActive
    },
    {
      id: 'theme',
      icon: Sparkles,
      label: t('header.themePicker.kicker'),
      onSelect: onOpenTheme
    },
    onOpenServerConfig && {
      id: 'server',
      icon: Server,
      label: t('header.serverConfigTitle'),
      onSelect: onOpenServerConfig
    },
    {
      id: 'logout',
      icon: LogOut,
      label: t('header.logoutTitle'),
      onSelect: onLogout,
      isDanger: true
    }
  ].filter(Boolean);

  const needle = query.trim().toLocaleLowerCase();
  const matches = label => !needle || label.toLocaleLowerCase().includes(needle);
  const shownTabs = visibleTabs.filter(tab => matches(tab.label));
  const shownActions = actions.filter(action => matches(action.label));
  const showFamilyTree =
    canManageFamily(activeMember) && matches(t('navigation.familyTree'));
  const hasResults = shownTabs.length || showFamilyTree || shownActions.length;
  const activeLabel = visibleTabs.find(tab => tab.id === activeTab)?.label;
  const limitReached = favoriteIds.length >= maxFavorites;

  const actionButtons = shownActions.map(action => {
    const Icon = action.icon;
    return (
      <button
        key={action.id}
        type="button"
        className={`side-panel-sub ${action.isActive ? 'is-active' : ''} ${action.isDanger ? 'is-danger' : ''}`}
        onClick={run(action.onSelect)}
      >
        <Icon size={17} />
        <span>{action.label}</span>
      </button>
    );
  });

  return createPortal(
    <div
      className={`side-panel-layer ${isOpen ? '' : 'is-closing'}`}
      onPointerDown={onClose}
    >
      <aside
        ref={panelRef}
        className="side-panel side-nav-glass"
        role="dialog"
        aria-modal="true"
        aria-labelledby="side-panel-title"
        tabIndex={-1}
        onPointerDown={event => event.stopPropagation()}
        onKeyDown={keepFocusInside}
      >
        <div className="side-panel-main">
          <div className="side-panel-header">
            <span className="side-panel-mark"><HeartHandshake size={22} /></span>
            <div>
              <strong>{PRODUCT_NAME}</strong>
              <small id="side-panel-title">{t('header.menu.title')}</small>
            </div>
            <button
              type="button"
              className="side-panel-close"
              onClick={onClose}
              aria-label={t('header.menu.close')}
            >
              <ChevronLeft size={19} />
            </button>
          </div>

          <label className="side-panel-search">
            <Search size={18} />
            <input
              type="search"
              value={query}
              onChange={event => setQuery(event.target.value)}
              placeholder={t('navigation.search')}
              aria-label={t('navigation.search')}
              autoComplete="off"
            />
          </label>

          <nav className="side-panel-list" aria-label={t('navigation.allAreas')}>
            {!needle && (
              <p className="side-panel-hint">
                {t('navigation.favoritesHint', { count: maxFavorites })}
              </p>
            )}
            {limitReached && (
              <p className="side-panel-limit" role="status">
                {t('navigation.favoritesLimit', { count: maxFavorites })}
              </p>
            )}
            {shownTabs.map(tab => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              const isFavorite = favoriteIds.includes(tab.id);
              const favoriteLabel = t(
                isFavorite
                  ? 'navigation.favoriteRemoveAria'
                  : 'navigation.favoriteAddAria',
                { name: tab.label }
              );
              return (
                <div className={`side-panel-row ${isActive ? 'active' : ''}`} key={tab.id}>
                  <button
                    type="button"
                    className="side-panel-link"
                    onClick={run(setActiveTab, tab.id)}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <Icon size={20} />
                    <span>{tab.label}</span>
                    {tab.badge && <span className="side-panel-badge">{tab.badge}</span>}
                  </button>
                  <button
                    type="button"
                    className={`side-panel-star ${isFavorite ? 'is-favorite' : ''}`}
                    aria-disabled={tab.id === 'dashboard' || (!isFavorite && limitReached)}
                    onClick={() => toggleFavorite(tab.id)}
                    aria-label={favoriteLabel}
                    title={!isFavorite && limitReached
                      ? t('navigation.favoritesLimit', { count: maxFavorites })
                      : favoriteLabel}
                  >
                    <Star size={16} fill={isFavorite ? 'currentColor' : 'none'} />
                  </button>
                </div>
              );
            })}

            {showFamilyTree && (
              <div className="side-panel-row">
                <button
                  type="button"
                  className="side-panel-link"
                  onClick={run(onOpenFamilyTree)}
                >
                  <Network size={20} />
                  <span>{t('navigation.familyTree')}</span>
                </button>
              </div>
            )}

            {needle ? actionButtons : (
              <>
                <div className="side-panel-row">
                  <button
                    type="button"
                    className="side-panel-link"
                    onClick={() => setIsSettingsOpen(value => !value)}
                    aria-expanded={isSettingsOpen}
                    aria-controls="side-panel-settings"
                  >
                    <Settings size={20} />
                    <span>{t('header.menu.settings')}</span>
                    <ChevronDown size={17} className="side-panel-chevron" />
                  </button>
                </div>
                {isSettingsOpen && (
                  <div className="side-panel-subs" id="side-panel-settings">
                    {actionButtons.slice(0, -1)}
                    <LanguageSwitcher />
                    {actionButtons.slice(-1)}
                  </div>
                )}
              </>
            )}
            {!hasResults && (
              <p className="side-panel-hint" role="status">{t('navigation.searchEmpty')}</p>
            )}
          </nav>

          {showPlanningLocations && (
            <div
              className="side-panel-homes"
              role="group"
              aria-label={t('header.planLocationAria')}
            >
              <button
                type="button"
                className={activeHousehold === 'familie' ? 'active' : ''}
                onClick={run(onSelectHousehold, 'familie')}
                aria-pressed={activeHousehold === 'familie'}
              >
                <Home size={16} />
                <span>{t('header.ourHome')}</span>
              </button>
              <button
                type="button"
                className={activeHousehold === 'oma_opa' ? 'active' : ''}
                onClick={run(onSelectHousehold, 'oma_opa')}
                aria-pressed={activeHousehold === 'oma_opa'}
              >
                <Users size={16} />
                <span>{t('header.grandparentsHome')}</span>
              </button>
            </div>
          )}

          <button
            type="button"
            className="side-panel-profile"
            onClick={run(setIsProfileModalOpen, true)}
          >
            <ProfileAvatar member={activeMember} />
            <span>{activeMember?.name}</span>
            <MoreHorizontal size={18} />
          </button>
        </div>

        <div className="side-panel-strip">
          {areaQuickAdd && (
            <>
              <button
                type="button"
                className="side-panel-add"
                onClick={run(openQuickAdd, areaQuickAdd.type)}
                aria-label={t('profile:quickAdd.title')}
                title={t('profile:quickAdd.title')}
              >
                <Plus size={21} />
              </button>
              {quickAddTypes.map(({ type, icon: Icon }) => (
                <button
                  key={type}
                  type="button"
                  className="side-panel-tool"
                  onClick={run(openQuickAdd, type)}
                  aria-label={`${t('profile:quickAdd.title')}: ${t(`profile:quickAdd.types.${type}`)}`}
                  title={t(`profile:quickAdd.types.${type}`)}
                >
                  <Icon size={18} />
                </button>
              ))}
            </>
          )}
          <button
            type="button"
            className="side-panel-tool"
            onClick={run(onOpenTheme)}
            aria-label={t('header.themePicker.kicker')}
            title={t('header.themePicker.kicker')}
          >
            <Sparkles size={18} />
          </button>
          {activeLabel && (
            <span className="side-panel-area" aria-hidden="true">{activeLabel}</span>
          )}
        </div>
      </aside>
    </div>,
    document.body
  );
}
