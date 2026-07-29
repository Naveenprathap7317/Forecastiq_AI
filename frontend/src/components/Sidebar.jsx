import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  MessageSquare, 
  TrendingUp, 
  Database, 
  FileSpreadsheet, 
  Settings, 
  Plus, 
  DatabaseZap,
  LogOut,
  ChevronRight,
  Menu,
  X,
  Sparkles,
  Clock,
  RefreshCw,
  Trash2,
  Pin,
  PinOff
} from 'lucide-react';
import { fetchDatasetDetails, deleteDataset } from '../api';

const PIN_STORAGE_KEY = 'forecastiq_sidebar_pinned';

export default function Sidebar({
  activeTab,
  setActiveTab,
  database,
  user,
  onLogout,
  onNewChat,
  isOpen,
  setIsOpen,
  onConnectDB,
  onUploadFile,
  onRefreshData = () => {},
  onDeleteConnection = () => {}
}) {

  const [datasetDetail, setDatasetDetail] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [deletingConnection, setDeletingConnection] = useState(false);

  // Icon-rail by default on desktop; hovering (or pinning) expands it
  // as an overlay rather than pushing content, so there's no layout
  // shift. On mobile, `isOpen` (the hamburger toggle) already governs
  // full visibility, so folding it into `expanded` means mobile shows
  // full labels whenever it's open, with no separate logic needed.
  const [pinned, setPinned] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(PIN_STORAGE_KEY) === 'true';
  });
  const [hovered, setHovered] = useState(false);
  const expanded = pinned || hovered || isOpen;

  const togglePin = () => {
    setPinned(prev => {
      const next = !prev;
      localStorage.setItem(PIN_STORAGE_KEY, String(next));
      return next;
    });
  };

  useEffect(() => {
    let isMounted = true;
    if (database?.id) {
      fetchDatasetDetails(database.id)
        .then(d => { if (isMounted) setDatasetDetail(d); })
        .catch(() => { if (isMounted) setDatasetDetail(null); });
    } else {
      setDatasetDetail(null);
    }
    return () => { isMounted = false; };
  }, [database?.id]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshData();
      if (database?.id) {
        const d = await fetchDatasetDetails(database.id);
        setDatasetDetail(d);
      }
    } finally {
      setRefreshing(false);
    }
  };

  const handleDeleteConnection = async () => {
    if (!database?.id) return;
    if (!window.confirm(`Delete "${database.name}"? This removes the dataset and its forecasts permanently.`)) return;
    setDeletingConnection(true);
    try {
      await deleteDataset(database.id);
      onDeleteConnection();
    } catch (err) {
      console.error(err);
    } finally {
      setDeletingConnection(false);
    }
  };

  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'chat', label: 'AI Chat', icon: MessageSquare, badge: 'AI' },
    { id: 'forecasts', label: 'Forecasts', icon: TrendingUp },
    { id: 'analytics', label: 'Data Quality', icon: Database },
    { id: 'history', label: 'History Logs', icon: Clock },
    { id: 'reports', label: 'Saved Reports', icon: FileSpreadsheet },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div 
          id="sidebar-backdrop"
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar container */}
      <aside
        id="app-sidebar"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        className={`fixed inset-y-0 left-0 z-50 flex flex-col w-64 bg-slate-950 text-slate-100 border-r border-slate-800/60 transform lg:transform-none transition-all duration-200 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        } ${expanded ? 'lg:w-64 lg:shadow-2xl lg:shadow-black/40' : 'lg:w-16'}`}
      >
        {/* Header Logo */}
        <div className={`p-4 flex items-center border-b border-slate-800/40 ${expanded ? 'justify-between' : 'lg:justify-center'}`}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex-shrink-0 flex items-center justify-center w-10 h-10 rounded-xl bg-blue-600 shadow-lg shadow-blue-500/20 text-white">
              <DatabaseZap className="w-5 h-5" />
            </div>
            {expanded && (
              <div className="min-w-0">
                <h1 className="text-base font-black font-display tracking-tight leading-none bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent truncate">
                  ForecastIQ AI
                </h1>
                <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">
                  Decision Intelligence
                </span>
              </div>
            )}
          </div>

          {expanded && (
            <button
              id="sidebar-pin-toggle"
              onClick={togglePin}
              title={pinned ? 'Unpin sidebar (auto-hide on mouse leave)' : 'Pin sidebar open'}
              className={`hidden lg:flex flex-shrink-0 p-1.5 rounded-lg transition-colors ${
                pinned ? 'text-blue-400 bg-blue-500/10' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800/60'
              }`}
            >
              {pinned ? <Pin className="w-3.5 h-3.5" /> : <PinOff className="w-3.5 h-3.5" />}
            </button>
          )}

          <button 
            id="close-sidebar-mobile"
            className="p-1 text-slate-400 hover:text-white lg:hidden rounded-lg hover:bg-slate-800/60 flex-shrink-0"
            onClick={() => setIsOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Create Chat Action Button */}
        <div className="px-3 pt-6">
          <button
            id="new-chat-btn"
            onClick={() => {
              onNewChat();
              setActiveTab('chat');
              setIsOpen(false);
            }}
            title="New Chat"
            className={`w-full flex items-center justify-center gap-2 py-3 rounded-xl font-medium text-sm text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 shadow-md shadow-blue-500/10 transition-all duration-200 group active:scale-98 ${
              expanded ? 'px-4' : 'px-0'
            }`}
          >
            <Plus className="w-4 h-4 transition-transform duration-200 group-hover:rotate-90 flex-shrink-0" />
            {expanded && <span>New Chat</span>}
          </button>
        </div>

        {/* Navigation list */}
        <nav className="flex-1 px-2.5 py-6 space-y-1.5 overflow-y-auto overflow-x-hidden no-scrollbar">
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                id={`sidebar-tab-${item.id}`}
                onClick={() => {
                  setActiveTab(item.id);
                  setIsOpen(false);
                }}
                title={item.label}
                className={`w-full flex items-center px-3 py-2.5 rounded-xl font-medium text-sm transition-all duration-150 ${
                  expanded ? 'justify-between' : 'justify-center'
                } ${
                  isActive
                    ? 'bg-blue-600/15 text-blue-400 border border-blue-500/20 shadow-sm shadow-blue-500/5'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900/40 border border-transparent'
                }`}
              >
                <div className={`flex items-center gap-3 min-w-0 ${expanded ? '' : 'justify-center'}`}>
                  <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-blue-400' : 'text-slate-400'}`} />
                  {expanded && <span className="truncate">{item.label}</span>}
                </div>
                {expanded && item.badge && (
                  <span className="flex-shrink-0 flex items-center gap-0.5 px-2 py-0.5 text-[9px] font-bold text-blue-300 bg-blue-500/10 rounded-full border border-blue-500/20 uppercase tracking-wider">
                    <Sparkles className="w-2.5 h-2.5" />
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          {/* Data Sources Action Panel — collapses away entirely on
              the icon rail; full detail (buttons + Active Source card)
              only makes sense once expanded. */}
          {expanded && (
            <div className="pt-6 mt-6 border-t border-slate-800/40">
              <div className="px-3.5 pb-2.5 flex items-center justify-between text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <span>Data Integrations</span>
              </div>

              <div className="px-3.5 space-y-2">
                {/* Connect DB Button */}
                <button
                  id="connect-db-action-btn"
                  onClick={onConnectDB}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white bg-slate-900/60 hover:bg-slate-900 border border-slate-800/60 hover:border-slate-700 transition-all cursor-pointer text-left"
                >
                  <div className="p-1.5 bg-blue-500/10 text-blue-400 rounded-lg">
                    <Database className="w-3.5 h-3.5" />
                  </div>
                  <span>Connect Database</span>
                </button>

                {/* Upload File CSV/Excel Button */}
                <button
                  id="upload-file-action-btn"
                  onClick={onUploadFile}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white bg-slate-900/60 hover:bg-slate-900 border border-slate-800/60 hover:border-slate-700 transition-all cursor-pointer text-left"
                >
                  <div className="p-1.5 bg-emerald-500/10 text-emerald-400 rounded-lg">
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                  </div>
                  <span>Upload CSV / Excel</span>
                </button>
              </div>

              {/* Current Active Source Indicator */}
              {database && (
                <div className="mt-4 mx-3.5 p-3 rounded-2xl bg-slate-900/20 border border-slate-900/80 space-y-2">
                  <div className="flex items-center gap-1.5">
                    <span className="flex h-2 w-2 relative">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                    </span>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Active Source</span>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-200 truncate">{database.name}</h4>
                    <p className="text-[9px] text-slate-500 font-medium mt-0.5 uppercase tracking-wide">
                      {datasetDetail
                        ? `${datasetDetail.type || 'File'} • ${datasetDetail.rows?.toLocaleString() ?? '—'} rows • ${datasetDetail.columns?.length ?? '—'} cols`
                        : `${database.type || 'Data Connection'} • Loading…`}
                    </p>
                  </div>

                  {/* Real quick actions, not decorative menu items */}
                  <div className="pt-2 border-t border-slate-800/40 flex items-center gap-1.5">
                    <button
                      onClick={handleRefresh}
                      disabled={refreshing}
                      title="Refresh Data"
                      className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[9px] font-bold text-slate-400 hover:text-white bg-slate-900/40 hover:bg-slate-800 transition-colors disabled:opacity-60"
                    >
                      <RefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
                      Refresh
                    </button>
                    <button
                      onClick={() => setActiveTab('settings')}
                      title="Manage Sources"
                      className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[9px] font-bold text-slate-400 hover:text-white bg-slate-900/40 hover:bg-slate-800 transition-colors"
                    >
                      <Settings className="w-3 h-3" />
                      Manage
                    </button>
                    <button
                      onClick={handleDeleteConnection}
                      disabled={deletingConnection}
                      title="Delete Connection"
                      className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[9px] font-bold text-rose-400 hover:text-white bg-slate-900/40 hover:bg-rose-900/40 transition-colors disabled:opacity-60"
                    >
                      <Trash2 className="w-3 h-3" />
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </nav>

        {/* User Card */}
        {user && (
          <div className="p-3 border-t border-slate-800/40 bg-slate-900/10">
            <div className={`flex items-center gap-3 p-1 ${expanded ? '' : 'justify-center'}`}>
              <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold text-sm flex-shrink-0 ring-2 ring-slate-800">
                {(user.username || '?').charAt(0).toUpperCase()}
              </div>
              {expanded && (
                <>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-xs font-semibold text-slate-200 truncate">{user.username}</h4>
                  </div>
                  <button
                    id="sidebar-logout-btn"
                    onClick={onLogout}
                    title="Logout"
                    className="p-1.5 text-slate-500 hover:text-rose-400 rounded-lg hover:bg-rose-500/10 transition-colors flex-shrink-0"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </aside>
    </>
  );
}