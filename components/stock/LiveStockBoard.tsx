'use client';

import React, { useState, useEffect } from 'react';
import { PublicStockLot, StockStatus } from '@/db/schema';
import { formatDate } from '@/lib/utils';
import { StockStatusBadge } from '@/components/ui/StockStatusBadge';
import { StockFilter } from './StockFilter';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';
import { useShopContact } from '@/components/layout/ShopContactContext';
import { AlertCircle, MapPin, RefreshCw, Phone, LayoutGrid, List, Box } from 'lucide-react';

interface Metrics {
  totalQuantityKg: number;
  totalQuantityMt: number;
  totalLotsCount: number;
  inStockLotsCount: number;
  lowStockLotsCount: number;
  outOfStockLotsCount: number;
  lastUpdated: string;
}

export function LiveStockBoard() {
  const contact = useShopContact();
  const [items, setItems] = useState<PublicStockLot[]>([]);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('All');
  const [selectedDiameter, setSelectedDiameter] = useState<number | 'all'>('all');
  const [selectedStatus, setSelectedStatus] = useState('all');

  async function fetchStockData() {
    try {
      setRefreshing(true);
      setError(null);
      const res = await fetch('/api/stock', { cache: 'no-store' });
      const json = await res.json();
      if (json.success) {
        setItems(json.data || []);
        setMetrics(json.metrics || null);
      } else {
        setError(json.error || 'Failed to retrieve live stock data');
      }
    } catch (err) {
      console.error('Failed to load stock data:', err);
      setError('Unable to connect to Salem yard inventory server. Please try again or call dispatch.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  // The 6-column table hides quantity and status on phones; start on cards there.
  useEffect(() => {
    if (window.matchMedia('(max-width: 767px)').matches) setViewMode('cards');
  }, []);

  useEffect(() => {
    fetchStockData();
  }, []);

  const brandsList = Array.from(new Set(items.map((i) => i.brand_name))).filter(Boolean);
  const diametersList = Array.from(new Set(items.map((i) => i.diameter_mm)))
    .filter(Boolean)
    .sort((a, b) => a - b);

  const filteredItems = items.filter((item) => {
    const matchesBrand = selectedBrand === 'All' || item.brand_name === selectedBrand;
    const matchesDiameter = selectedDiameter === 'all' || item.diameter_mm === selectedDiameter;
    const matchesStatus = selectedStatus === 'all' || item.stock_status === selectedStatus;
    const query = searchTerm.toLowerCase();
    const matchesSearch =
      item.lot_number.toLowerCase().includes(query) ||
      item.brand_name.toLowerCase().includes(query) ||
      item.grade.toLowerCase().includes(query) ||
      item.location.toLowerCase().includes(query) ||
      `${item.diameter_mm}mm`.includes(query);

    return matchesBrand && matchesDiameter && matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-10 pb-6" aria-live="polite">
        {[
          ['Total yard stock', metrics ? `${metrics.totalQuantityMt.toLocaleString('en-IN')} MT` : '–'],
          ['Lots ready to load', metrics ? metrics.inStockLotsCount : '–'],
          ['Lots running low', metrics ? metrics.lowStockLotsCount : '–'],
          ['Last updated', metrics ? formatDate(metrics.lastUpdated) : '–'],
        ].map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse justify-end">
            <dt className="mt-2 text-steel-700">{label}</dt>
            <dd
              className={"text-2xl md:text-3xl font-semibold tracking-tight leading-none tabular-nums"}
            >
              {value}
            </dd>
          </div>
        ))}
      </dl>

      {/* Search and Filters */}
      <StockFilter
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        selectedBrand={selectedBrand}
        onBrandChange={setSelectedBrand}
        selectedDiameter={selectedDiameter}
        onDiameterChange={setSelectedDiameter}
        selectedStatus={selectedStatus}
        onStatusChange={setSelectedStatus}
        brandsList={brandsList.length > 0 ? brandsList : ['TATA TISCON', 'SURYADEV', 'AGNI', 'SSI TMT', 'JPR']}
        diametersList={diametersList.length > 0 ? diametersList : [8, 10, 12, 16, 20, 25]}
        onRefresh={fetchStockData}
        isRefreshing={refreshing}
      />

      {/* View Switcher Header */}
      <div className="flex items-center justify-between text-steel-700 pt-2">
        <span>
          Showing <strong className="text-accent">{filteredItems.length}</strong> lots in the Salem yard
        </span>

        <div className="flex items-center gap-1 bg-white rounded-full p-1">
          <button
            onClick={() => setViewMode('table')}
            className={`p-2 rounded-full transition-colors cursor-pointer ${
              viewMode === 'table' ? 'bg-accent text-white' : 'text-steel-500 hover:text-accent'
            }`}
            aria-label="Show as table"
            aria-pressed={viewMode === 'table'}
          >
            <List className="w-4 h-4" />
          </button>
          <button
            onClick={() => setViewMode('cards')}
            className={`p-2 rounded-full transition-colors cursor-pointer ${
              viewMode === 'cards' ? 'bg-accent text-white' : 'text-steel-500 hover:text-accent'
            }`}
            aria-label="Show as cards"
            aria-pressed={viewMode === 'cards'}
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Error / Offline State */}
      {error && (
        <div className="p-5 rounded-panel bg-rose-50 text-rose-800 text-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 flex-shrink-0 text-rose-600" />
            <div>
              <p className="font-semibold text-rose-900">We could not load the yard list</p>
              <p className="text-xs text-rose-700 mt-0.5">{error}</p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={fetchStockData}
            className="bg-white whitespace-nowrap cursor-pointer"
          >
            Try again
          </Button>
        </div>
      )}

      {/* Loading State */}
      {loading ? (
        <div className="py-24 text-center bg-white rounded-panel">
          <RefreshCw className="w-8 h-8 animate-spin text-brand-600 mx-auto mb-3" />
          <p className="text-base font-bold text-accent">Loading the yard list</p>
          <p className="text-xs text-steel-500 mt-1">This takes a moment</p>
        </div>
      ) : error && items.length === 0 ? null : filteredItems.length === 0 ? (
        /* Empty State */
        <EmptyState
          title="No lots match"
          description="Try fewer filters, or call the Salem yard desk and we will check for you."
          actionLabel="Clear filters"
          onAction={() => {
            setSearchTerm('');
            setSelectedBrand('All');
            setSelectedDiameter('all');
            setSelectedStatus('all');
          }}
        />
      ) : viewMode === 'cards' ? (
        /* Mobile Cards View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((lot) => (
            <div key={lot.id} className="p-7 rounded-panel bg-white flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-accent">{lot.brand_name}</span>
                  <StockStatusBadge status={lot.stock_status} size="sm" />
                </div>

                <div>
                  <h4 className="text-base font-bold text-accent">
                    {lot.diameter_mm} mm TMT Rebar ({lot.grade})
                  </h4>
                  <div className="text-xs text-steel-500 tabular-nums mt-0.5">Lot: {lot.lot_number}</div>
                </div>

                <div className="py-3 flex items-center justify-between">
                  <div>
                    <div className="text-xs text-steel-500">Available Weight</div>
                    <div className="text-lg tabular-nums font-extrabold text-accent">
                      {lot.quantity_kg.toLocaleString()} kg
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-steel-500">Metric Tonnage</div>
                    <div className="text-sm tabular-nums font-bold text-brand-600">{lot.quantity_mt.toFixed(3)} MT</div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs text-steel-600">
                  <MapPin className="w-3.5 h-3.5 text-steel-400" />
                  <span>
                    {lot.location} {lot.bay_number ? `(${lot.bay_number})` : ''}
                  </span>
                </div>
              </div>

              <div className="pt-4 mt-3 border-t border-steel-100 flex items-center justify-between">
                <span className="text-xs text-steel-500">Updated: {formatDate(lot.last_updated)}</span>
                <Button
                  href={`https://wa.me/${contact.whatsapp.number}?text=Hello%20Thirupathi%20Steels,%20I%20want%20to%20enquire%20about%20lot%20${encodeURIComponent(
                    lot.lot_number,
                  )}%20(${lot.brand_name}%20${lot.diameter_mm}mm)`}
                  variant="outline"
                  size="sm"
                  className="text-xs py-1 cursor-pointer"
                >
                  Enquire Lot
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Full Desktop Table View */
        <div className="rounded-panel bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-steel-700">
              <thead className="text-sm text-steel-700">
                <tr>
                  <th scope="col" className="px-6 pt-6 pb-3 font-medium">
                    Rebar & Grade
                  </th>
                  <th scope="col" className="px-6 pt-6 pb-3 font-medium">
                    Brand
                  </th>
                  <th scope="col" className="px-6 pt-6 pb-3 font-medium">
                    Lot # & Yard Bay
                  </th>
                  <th scope="col" className="px-6 pt-6 pb-3 font-medium">
                    Available Stock (kg / MT)
                  </th>
                  <th scope="col" className="px-6 pt-6 pb-3 font-medium">
                    Status
                  </th>
                  <th scope="col" className="px-6 pt-6 pb-3 font-medium text-right">
                    Dispatch Enquiry
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-steel-200/80">
                {filteredItems.map((lot) => (
                  <tr key={lot.id} className="hover:bg-brand-50/40 transition-colors">
                    <td className="px-6 py-5">
                      <div className="font-bold text-accent">{lot.diameter_mm} mm TMT Rebar</div>
                      <div className="text-xs text-steel-500 flex items-center gap-2 mt-0.5">
                        <span className="tabular-nums text-brand-600 font-semibold">{lot.grade}</span>
                        <span>•</span>
                        <span>IS 1786 Certified</span>
                      </div>
                    </td>

                    <td className="px-6 py-5">
                      <span className="font-semibold text-accent">{lot.brand_name}</span>
                    </td>

                    <td className="px-6 py-5">
                      <div className="tabular-nums text-xs text-accent font-semibold">{lot.lot_number}</div>
                      <div className="flex items-center gap-1.5 text-xs text-steel-500 mt-0.5">
                        <MapPin className="w-3.5 h-3.5 text-steel-400" />
                        <span>
                          {lot.location} {lot.bay_number ? `(${lot.bay_number})` : ''}
                        </span>
                      </div>
                    </td>

                    <td className="px-6 py-5">
                      <div className="tabular-nums font-bold text-accent text-base">
                        {lot.quantity_kg.toLocaleString()} kg
                      </div>
                      <div className="text-xs tabular-nums text-brand-600 font-medium">
                        ({lot.quantity_mt.toFixed(3)} MT)
                      </div>
                      <div className="w-28 bg-steel-100 h-1.5 rounded-full mt-1.5 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            lot.stock_status === 'in_stock'
                              ? 'bg-emerald-600'
                              : lot.stock_status === 'low_stock'
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                          }`}
                          style={{
                            width: `${Math.min(100, Math.max(5, (lot.quantity_kg / 50000) * 100))}%`,
                          }}
                        />
                      </div>
                    </td>

                    <td className="px-6 py-5">
                      <StockStatusBadge status={lot.stock_status} size="sm" />
                    </td>

                    <td className="px-6 py-5 text-right">
                      <Button
                        href={`https://wa.me/${contact.whatsapp.number}?text=Hello%20Thirupathi%20Steels,%20I%20want%20to%20enquire%20about%20lot%20${encodeURIComponent(
                          lot.lot_number,
                        )}%20(${lot.brand_name}%20${lot.diameter_mm}mm)`}
                        variant="outline"
                        size="sm"
                        className="text-xs py-1 cursor-pointer"
                      >
                        Enquire Lot
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Confidentiality & Yard Dispatch Notice */}
      <div className="pt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-steel-700">
        <div className="flex items-center gap-2">
          <Phone className="w-4 h-4 text-brand-600 flex-shrink-0" />
          <span>
            Need urgent truckload bookings or custom cutting? Call Salem yard directly at{' '}
            <strong className="text-accent">{contact.phones[0].display}</strong>
          </span>
        </div>
        <Button href="/contact" variant="outline" size="sm" className="whitespace-nowrap cursor-pointer">
          Contact Yard Office
        </Button>
      </div>
    </div>
  );
}
