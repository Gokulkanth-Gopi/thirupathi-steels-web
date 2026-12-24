import React from 'react';
import { cn } from '@/lib/utils';
import { Search, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export interface StockFilterProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  selectedBrand: string;
  onBrandChange: (brand: string) => void;
  selectedDiameter: number | 'all';
  onDiameterChange: (diameter: number | 'all') => void;
  selectedStatus: string;
  onStatusChange: (status: string) => void;
  brandsList: string[];
  diametersList?: number[];
  onRefresh?: () => void;
  isRefreshing?: boolean;
}

export function StockFilter({
  searchTerm,
  onSearchChange,
  selectedBrand,
  onBrandChange,
  selectedDiameter,
  onDiameterChange,
  selectedStatus,
  onStatusChange,
  brandsList,
  diametersList = [8, 10, 12, 16, 20, 25],
  onRefresh,
  isRefreshing = false,
}: StockFilterProps) {
  const statusOptions = [
    { value: 'all', label: 'All Statuses' },
    { value: 'in_stock', label: 'In Stock' },
    { value: 'low_stock', label: 'Low Stock' },
    { value: 'out_of_stock', label: 'Out of Stock (0 kg)' },
  ];

  return (
    <div className="p-5 sm:p-7 rounded-panel bg-white space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
        {/* Search Input */}
        <div className="md:col-span-7 relative">
          <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-steel-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Search stock lots"
            placeholder="Search lot, brand, size or bay"
            className="w-full pl-11 pr-4 py-3 bg-field rounded-full text-accent placeholder-steel-600"
          />
        </div>

        {/* Status Dropdown */}
        <div className="md:col-span-4">
          <select
            value={selectedStatus}
            onChange={(e) => onStatusChange(e.target.value)}
            aria-label="Filter by Status"
            className="w-full px-4 py-3 bg-field rounded-full text-accent cursor-pointer"
          >
            {statusOptions.map((st) => (
              <option key={st.value} value={st.value}>
                {st.label}
              </option>
            ))}
          </select>
        </div>

        {/* Refresh button */}
        {onRefresh && (
          <div className="md:col-span-1 flex justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="w-full h-12 md:w-12 md:px-0"
              aria-label="Refresh stock"
            >
              <RefreshCw className={cn('w-4 h-4', isRefreshing && 'animate-spin text-brand-600')} />
            </Button>
          </div>
        )}
      </div>

      {/* Diameter & Brand Fast-Filter Pills */}
      <div className="space-y-3 text-sm">
        {/* Diameter Pills */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="w-20 font-medium text-steel-700">Size</span>
          <button
            onClick={() => onDiameterChange('all')}
            className={cn(
              'px-4 py-2 rounded-full font-medium transition-colors cursor-pointer',
              selectedDiameter === 'all' ? 'bg-accent text-white' : 'bg-field text-accent hover:bg-steel-200',
            )}
          >
            All Sizes
          </button>
          {diametersList.map((d) => (
            <button
              key={d}
              onClick={() => onDiameterChange(d)}
              className={cn(
                'px-4 py-2 rounded-full font-medium transition-colors cursor-pointer',
                selectedDiameter === d ? 'bg-accent text-white' : 'bg-field text-accent hover:bg-steel-200',
              )}
            >
              {d} mm
            </button>
          ))}
        </div>

        {/* Brand Pills */}
        <div className="flex flex-wrap items-center gap-1.5 ">
          <span className="w-20 font-medium text-steel-700">Brand</span>
          <button
            onClick={() => onBrandChange('All')}
            className={cn(
              'px-4 py-2 rounded-full font-medium transition-colors cursor-pointer',
              selectedBrand === 'All' ? 'bg-accent text-white' : 'bg-field text-accent hover:bg-steel-200',
            )}
          >
            All Brands
          </button>
          {brandsList.map((brand) => (
            <button
              key={brand}
              onClick={() => onBrandChange(brand)}
              className={cn(
                'px-4 py-2 rounded-full font-medium transition-colors cursor-pointer',
                selectedBrand === brand ? 'bg-accent text-white' : 'bg-field text-accent hover:bg-steel-200',
              )}
            >
              {brand}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
