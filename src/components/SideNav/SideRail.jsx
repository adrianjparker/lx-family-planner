import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PanelLeftOpen } from 'lucide-react';
import { useFamily } from '../../context/FamilyContext';
import { useNavigationTabs } from '../../hooks/useNavigationTabs';
import { useNavigationFavorites } from '../../hooks/useNavigationFavorites';
import ProfileAvatar from './ProfileAvatar';

/**
 * Narrow glass rail on wide screens. Favorites come first, every other area
 * follows below the divider, so each area stays one tap away. Names appear as
 * a tooltip for mouse and keyboard; on touch the opened panel shows them.
 */
export default function SideRail({ isOpen, onOpen }) {
  const { t } = useTranslation('chrome');
  const { activeTab, setActiveTab, activeMember, setIsProfileModalOpen } = useFamily();
  const { visibleTabs } = useNavigationTabs();
  const { favoriteIds, favoriteTabs } = useNavigationFavorites(visibleTabs);
  const railRef = useRef(null);
  const [tip, setTip] = useState(null);
  const otherTabs = visibleTabs.filter(tab => !favoriteIds.includes(tab.id));

  const showTip = (event, label) => {
    const target = event.currentTarget;
    if (
      event.type === 'focus'
        ? !target.matches(':focus-visible')
        : event.pointerType !== 'mouse'
    ) return;
    const box = target.getBoundingClientRect();
    const rail = railRef.current.getBoundingClientRect();
    setTip({ label, top: box.top - rail.top + box.height / 2 });
  };
  const tipProps = label => ({
    onPointerEnter: event => showTip(event, label),
    onPointerLeave: () => setTip(null),
    onFocus: event => showTip(event, label),
    onBlur: () => setTip(null)
  });

  const renderTab = tab => {
    const Icon = tab.icon;
    const isActive = activeTab === tab.id;
    return (
      <button
        key={tab.id}
        type="button"
        className={`side-rail-btn ${isActive ? 'active' : ''}`}
        onClick={() => setActiveTab(tab.id)}
        aria-label={tab.badge ? `${tab.label} ${tab.badge}` : tab.label}
        aria-current={isActive ? 'page' : undefined}
        {...tipProps(tab.label)}
      >
        <Icon size={20} />
        {tab.badge && <span className="side-rail-dot" aria-hidden="true" />}
      </button>
    );
  };

  return (
    <nav
      ref={railRef}
      className="side-rail side-nav-glass"
      aria-label={t('navigation.allAreas')}
    >
      <button
        type="button"
        className="side-rail-btn side-rail-open"
        onClick={onOpen}
        aria-label={t('header.menu.open')}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        {...tipProps(t('header.menu.open'))}
      >
        <PanelLeftOpen size={20} />
      </button>
      <div className="side-rail-items" onScroll={() => setTip(null)}>
        {favoriteTabs.map(renderTab)}
        {favoriteTabs.length > 0 && otherTabs.length > 0 && (
          <span className="side-rail-divider" aria-hidden="true" />
        )}
        {otherTabs.map(renderTab)}
      </div>
      <button
        type="button"
        className="side-rail-profile"
        onClick={() => setIsProfileModalOpen(true)}
        aria-label={activeMember?.name}
        {...tipProps(activeMember?.name)}
      >
        <ProfileAvatar member={activeMember} />
      </button>
      {tip && (
        <span className="side-rail-tip" style={{ top: tip.top }} aria-hidden="true">
          {tip.label}
        </span>
      )}
    </nav>
  );
}
