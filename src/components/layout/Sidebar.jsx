import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  Clock3,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
} from 'lucide-react';
import { BRAND_NAME, BRAND_SUBLABEL, BrandMark } from '../../constants/brand';
import {
  DASHBOARD,
  NAV_ITEMS,
  findLifecycleItem,
  normalizePath,
} from '../../config/navigation';
import Button from '../common/Button';
import Modal from '../common/Modal';

/**
 * Sidebar — brand, menu search and one flat list of the 16 ERP entries.
 *
 * Every entry is a real route, except Materials Management, which is shown as
 * a display-only "coming soon" entry. Submodule tabs stay inside their module
 * page. The list has no folder groups, chevrons or counts.
 */
export default function Sidebar({
  pathname,
  expanded,
  isMobile,
  mobileOpen,
  onToggle,
  onNavigate,
}) {
  const path = normalizePath(pathname);
  const activeItem = useMemo(() => findLifecycleItem(path), [path]);

  const [menuSearch, setMenuSearch] = useState('');
  const [tooltip, setTooltip] = useState(null);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  /* A route change ends a menu search. */
  useEffect(() => {
    setMenuSearch('');
  }, [pathname]);

  const query = menuSearch.trim().toLowerCase();
  const visibleItems = useMemo(() => {
    if (!query) return NAV_ITEMS;

    return NAV_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(query) ||
        item.searchTerms?.some((term) => term.includes(query)),
    );
  }, [query]);

  const showTip = (event, label) => {
    if (isMobile || expanded) return;
    const rect = event.currentTarget.getBoundingClientRect();
    setTooltip({ label, x: rect.right + 12, y: rect.top + rect.height / 2 });
  };

  const hideTip = () => setTooltip(null);

  const go = (to) => {
    onNavigate(to);
    if (query) setMenuSearch('');
  };

  const toggleLabel = isMobile
    ? 'Close Sidebar'
    : expanded
      ? 'Collapse Sidebar'
      : 'Expand Sidebar';
  const toggleShowsClose = isMobile ? mobileOpen : expanded;

  return (
    <>
      <aside
        id="app-sidebar"
        className={`app-sidebar${expanded ? ' expanded' : ''}${isMobile ? ' app-sidebar--mobile' : ''}${
          isMobile && mobileOpen ? ' is-open' : ''
        }`}
        aria-label="Sidebar navigation"
        onMouseLeave={() => setTooltip(null)}
      >
        <div className="sb-top">
          {/* Brand */}
          <div className="sb-logo">
            <BrandMark />
            <span className="sb-label sb-brand-text">
              <span className="sb-logo-text">{BRAND_NAME}</span>
              <span className="sb-logo-sub">{BRAND_SUBLABEL}</span>
            </span>
          </div>

          {/* Menu search */}
          <div className="sb-search">
            <div className="sb-search-wrap">
              <Search className="sb-search-icon" aria-hidden="true" />
              <input
                type="text"
                className="sb-search-input"
                placeholder="Search menu..."
                value={menuSearch}
                onChange={(event) => setMenuSearch(event.target.value)}
                aria-label="Search menu"
              />
            </div>
          </div>

          {/* Navigation — one flat list, no folder groups */}
          <nav className="sb-nav" aria-label="Primary">
            {visibleItems.map((item) => {
              const ItemIcon = item.icon;
              const isActive = activeItem?.key === item.key;
              const isComingSoon = Boolean(item.comingSoon);
              const accessibleLabel = isComingSoon ? `${item.label} — coming soon` : item.label;

              return (
                <button
                  key={item.key}
                  type="button"
                  className={`sb-nav-item${isActive ? ' is-active' : ''}${
                    isComingSoon ? ' is-coming-soon' : ''
                  }`}
                  onClick={() => {
                    /* A coming-soon entry owns no route, so it never navigates. */
                    if (!isComingSoon) go(item.path);
                  }}
                  onMouseEnter={(event) => showTip(event, accessibleLabel)}
                  onMouseLeave={hideTip}
                  aria-current={isActive ? 'page' : undefined}
                  aria-disabled={isComingSoon || undefined}
                  aria-label={accessibleLabel}
                  title={accessibleLabel}
                >
                  <ItemIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="sb-label">{item.label}</span>
                  {isComingSoon && (
                    <span className="sb-soon-badge" aria-hidden="true">
                      Coming soon
                    </span>
                  )}
                </button>
              );
            })}

            {query && visibleItems.length === 0 && (
              <p className="sb-empty">No menu item matches “{menuSearch}”.</p>
            )}
          </nav>
        </div>

        {/* Bottom utilities */}
        <div className="sb-bottom">
          <button
            type="button"
            onClick={onToggle}
            className="sb-nav-item"
            onMouseEnter={(event) => showTip(event, toggleLabel)}
            onMouseLeave={hideTip}
            aria-label={toggleLabel}
            aria-expanded={isMobile ? mobileOpen : expanded}
            aria-controls="app-sidebar"
          >
            {toggleShowsClose ? (
              <PanelLeftClose className="w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <PanelLeftOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span className="sb-label">{toggleLabel}</span>
          </button>

          <button
            type="button"
            className="sb-nav-item"
            onClick={() => go('/design-review')}
            onMouseEnter={(event) => showTip(event, 'Pending Approvals')}
            onMouseLeave={hideTip}
            aria-label="Pending Approvals (0)"
            title="No pending approvals in the frontend-only build"
          >
            <Clock3 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="sb-label">Pending Approvals</span>
            <span className="sb-notif-circle is-zero" aria-hidden="true">
              <span className="sb-notif-count">0</span>
            </span>
          </button>

          <button
            type="button"
            className="sb-nav-item"
            onClick={() => setNotificationsOpen(true)}
            onMouseEnter={(event) => showTip(event, 'Notifications')}
            onMouseLeave={hideTip}
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="sb-label">Notifications</span>
          </button>

          <button
            type="button"
            className="sb-nav-item sb-nav-item--danger"
            onClick={() => setSignOutOpen(true)}
            onMouseEnter={(event) => showTip(event, 'Sign Out')}
            onMouseLeave={hideTip}
            aria-label="Sign Out"
          >
            <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="sb-label">Sign Out</span>
          </button>
        </div>
      </aside>

      {!expanded &&
        !isMobile &&
        tooltip &&
        createPortal(
          <span className="sb-tooltip" role="tooltip" style={{ left: tooltip.x, top: tooltip.y }}>
            {tooltip.label}
          </span>,
          document.body,
        )}

      <Modal
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        title="Notifications"
        subtitle="Design reviews, approvals and change requests"
        maxWidth="max-w-sm"
        footer={
          <Button
            variant="ghost"
            onClick={() => {
              setNotificationsOpen(false);
              go('/design-review');
            }}
          >
            Go to Pending Reviews
          </Button>
        }
      >
        <p style={{ margin: 0 }}>
          No notifications yet. This frontend-only build has no backend feed to subscribe to.
        </p>
      </Modal>

      <Modal
        open={signOutOpen}
        onClose={() => setSignOutOpen(false)}
        title="Sign out?"
        subtitle="Mechanical Design · VISHAK TECH"
        maxWidth="max-w-sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setSignOutOpen(false)}>
              Cancel
            </Button>
            <Button
              icon={LogOut}
              onClick={() => {
                setSignOutOpen(false);
                onNavigate(DASHBOARD.path);
              }}
            >
              Sign Out
            </Button>
          </>
        }
      >
        <p style={{ margin: 0 }}>
          This layout is a frontend-only build, so no session is stored. Signing out returns the
          workspace to the Dashboard.
        </p>
      </Modal>
    </>
  );
}
