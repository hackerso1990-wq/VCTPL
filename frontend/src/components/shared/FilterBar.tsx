import React from 'react';
import { cn } from '@/lib/utils';
import { Search, Filter, X } from 'lucide-react';

export interface FilterOption {
  label: string;
  value: string;
}

export interface FilterBarProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  selectedCategory?: string;
  onCategoryChange?: (category: string) => void;
  categories?: FilterOption[];
  totalResults?: number;
  className?: string;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  searchValue,
  onSearchChange,
  searchPlaceholder = 'ابحث بالعنوان أو الكود أو الكلمة المفتاحية...',
  selectedCategory,
  onCategoryChange,
  categories = [],
  totalResults,
  className,
}) => {
  return (
    <div
      className={cn(
        'rounded-2xl p-4 bg-navy-900/90 border border-navy-750/80 backdrop-blur-md shadow-navy-md space-y-3',
        className
      )}
    >
      <div className="flex flex-col sm:flex-row items-center gap-3">
        {/* Search Input */}
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full bg-navy-950/70 border border-navy-750 rounded-xl pr-10 pl-9 py-2 text-xs text-gray-200 placeholder:text-gray-500 focus:outline-none focus:border-gold-500/40 focus:ring-1 focus:ring-gold-500/40 transition-colors"
          />
          {searchValue && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white p-0.5 rounded transition-colors"
              aria-label="مسح البحث"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {totalResults !== undefined && (
          <div className="shrink-0 text-xs text-gray-400 font-mono">
            النتائج: <span className="text-gold-400 font-bold">{totalResults}</span>
          </div>
        )}
      </div>

      {/* Category Pills */}
      {categories.length > 0 && onCategoryChange && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 pt-1 scrollbar-none">
          <Filter className="w-3.5 h-3.5 text-gray-400 shrink-0 ml-1" />
          {categories.map((cat) => {
            const isActive = selectedCategory === cat.value;
            return (
              <button
                key={cat.value}
                onClick={() => onCategoryChange(cat.value)}
                className={cn(
                  'px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-all select-none',
                  isActive
                    ? 'bg-gold-500/20 text-gold-400 border border-gold-500/40 font-bold shadow-gold-sm'
                    : 'bg-navy-950/70 text-gray-400 hover:text-white border border-navy-750 hover:border-navy-700'
                )}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
