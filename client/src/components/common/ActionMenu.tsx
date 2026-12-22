// [GSA-COM-F-CM-02: Reusable 3-Dot Action Menu Component]
import React, { useState, useEffect, useRef } from 'react';
import { MoreVertical } from 'lucide-react';

export interface ActionMenuItem {
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  variant?: 'default' | 'danger';
}

interface ActionMenuProps {
  items: ActionMenuItem[];
  size?: 'sm' | 'md';
  title?: string;
}

export const ActionMenu: React.FC<ActionMenuProps> = ({ items, size = 'md', title }) => {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  if (items.length === 0) return null;

  return (
    <div className="relative shrink-0" ref={menuRef} onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        title={title}
        onClick={() => setIsOpen((v) => !v)}
        className={`${size === 'sm' ? 'p-1.5 rounded-lg border' : 'p-1.5 rounded-xl'} transition-colors ${
          isOpen
            ? 'bg-slate-800 text-white border-slate-800'
            : size === 'sm'
              ? 'bg-slate-100 text-slate-600 hover:bg-slate-200 border-slate-200'
              : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100'
        }`}
      >
        <MoreVertical className={size === 'sm' ? 'w-3.5 h-3.5' : 'w-5 h-5'} />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-1 w-40 bg-white rounded-xl shadow-xl border border-slate-200 py-1 z-50 text-left">
          {items.map((item, index) => (
            <button
              key={index}
              type="button"
              onClick={() => {
                setIsOpen(false);
                item.onClick();
              }}
              className={`w-full text-left px-3 py-2 text-[11px] font-bold flex items-center gap-2 transition-colors ${
                item.variant === 'danger'
                  ? 'text-rose-600 hover:bg-rose-50 border-t border-slate-100'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              {item.icon && <span className="shrink-0">{item.icon}</span>}
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
