import React from 'react';
import { Plus } from 'lucide-react';
import logoImg from '../assets/logo.png';
import OdometerNumber from './OdometerNumber.jsx';
import { Tooltip } from './Tooltip.jsx';

/**
 * Discord-style far-left Server Rail.
 * Bouncy squircle morphing (50% circle -> 14px radius on hover/active),
 * left-edge active/unread pill indicator, and + Create Server button.
 */
export default function ServerRail({
  servers,
  channels,
  activeServerId,
  onSelectServer,
  onOpenCreateServer,
}) {
  const dmUnread = channels
    .filter((c) => c.serverId === 'home')
    .reduce((sum, c) => sum + c.unread, 0);

  return (
    <nav className="server-rail" aria-label="Servers">
      {/* Direct Messages (Home) */}
      <div className={`rail-item ${activeServerId === 'home' ? 'is-active' : ''}`}>
        <span className="rail-pill" aria-hidden="true" />
        <Tooltip label="Direct Messages" side="right">
          <button
            type="button"
            className="rail-btn is-home press-squash"
            onClick={() => onSelectServer('home')}
            aria-label="Direct Messages"
            aria-current={activeServerId === 'home' ? 'page' : undefined}
          >
            <img src={logoImg} alt="Chattingo" className="rail-logo-img" />
            {dmUnread > 0 && (
              <span className="rail-badge">
                <OdometerNumber value={dmUnread} />
              </span>
            )}
          </button>
        </Tooltip>
      </div>

      <div className="rail-divider" aria-hidden="true" />

      {/* Guild / Server list */}
      <div className="rail-servers">
        {servers.map((srv) => {
          const isActive = activeServerId === srv.id;
          const unread = channels
            .filter((c) => c.serverId === srv.id)
            .reduce((sum, c) => sum + c.unread, 0);

          return (
            <div
              key={srv.id}
              className={`rail-item ${isActive ? 'is-active' : ''} ${
                unread > 0 ? 'has-unread' : ''
              }`}
            >
              <span className="rail-pill" aria-hidden="true" />
              <Tooltip label={srv.name} side="right">
                <button
                  type="button"
                  className="rail-btn press-squash"
                  style={
                    isActive
                      ? { backgroundColor: srv.color, color: '#12110f' }
                      : { '--srv-color': srv.color }
                  }
                  onClick={() => onSelectServer(srv.id)}
                  aria-label={srv.name}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <span className="rail-initials">{srv.initials}</span>
                  {unread > 0 && (
                    <span className="rail-badge">
                      <OdometerNumber value={unread} />
                    </span>
                  )}
                </button>
              </Tooltip>
            </div>
          );
        })}

        {/* Create Server button */}
        <div className="rail-item">
          <Tooltip label="Create a Server" side="right">
            <button
              type="button"
              className="rail-btn is-add press-squash"
              onClick={onOpenCreateServer}
              aria-label="Create a Server"
            >
              <Plus size={20} strokeWidth={1.75} />
            </button>
          </Tooltip>
        </div>
      </div>
    </nav>
  );
}
