'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Send, CheckCircle2, AlertCircle } from 'lucide-react';
import { APPROVED_BRANDS } from '@/lib/constants/brands';
import { useShopContact } from '@/components/layout/ShopContactContext';

export function ContactForm() {
  const contact = useShopContact();
  const [submitted, setSubmitted] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    brand: 'TATA TISCON',
    quantity: '',
    location: '',
    message: '',
  });

  // There is no enquiry backend: the message goes to the yard's WhatsApp, sent by the customer.
  const enquiryUrl = `https://wa.me/${contact.whatsapp.number}?text=${encodeURIComponent(
    [
      'TMT pricing enquiry',
      `Name: ${formData.name}`,
      `Phone: ${formData.phone}`,
      `Brand: ${formData.brand}`,
      `Quantity: ${formData.quantity || '-'}`,
      `Site: ${formData.location || '-'}`,
      `Notes: ${formData.message || '-'}`,
    ].join('\n'),
  )}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    window.open(enquiryUrl, '_blank', 'noopener,noreferrer');
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <div className="rounded-panel bg-white p-8 sm:p-12 space-y-5">
        <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
          <CheckCircle2 className="w-6 h-6" />
        </div>
        <h3 className="text-2xl">One more step: press send in WhatsApp</h3>
        <p className="text-lg text-steel-700 leading-relaxed">
          Your enquiry is filled in and addressed to our Salem yard. It reaches us only after you send it.{' '}
          <a href={enquiryUrl} target="_blank" rel="noopener noreferrer" className="font-bold text-brand-600 underline">
            Open WhatsApp
          </a>{' '}
          or call{' '}
          <a href={`tel:${contact.phones[0].tel}`} className="font-bold text-brand-600 underline">
            {contact.phones[0].display}
          </a>
          .
        </p>
        <div className="pt-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSubmitted(false);
              setFormData({
                name: '',
                phone: '',
                brand: 'TATA TISCON',
                quantity: '',
                location: '',
                message: '',
              });
            }}
          >
            Write another enquiry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-panel bg-white p-6 sm:p-10">
      <div className="mb-6">
        <h2 className="text-2xl md:text-3xl">Ask for a price</h2>
        <p className="mt-3 text-steel-700">Fill this in and it opens in WhatsApp, ready to send to our yard.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label htmlFor="cf-name" className="block font-medium mb-2">
              Your name or firm
            </label>
            <input
              id="cf-name"
              name="name"
              autoComplete="name"
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Ramesh Kumar, Salem Builders"
              className="w-full px-4 py-3 bg-field rounded-2xl text-accent placeholder-steel-600"
            />
          </div>

          <div>
            <label htmlFor="cf-phone" className="block font-medium mb-2">
              Phone number
            </label>
            <input
              id="cf-phone"
              name="phone"
              autoComplete="tel"
              type="tel"
              required
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              placeholder="98421 00000"
              className="w-full px-4 py-3 bg-field rounded-2xl text-accent placeholder-steel-600"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label htmlFor="cf-brand" className="block font-medium mb-2">
              Preferred brand
            </label>
            <select
              id="cf-brand"
              name="brand"
              autoComplete="off"
              value={formData.brand}
              onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
              className="w-full px-4 py-3 bg-field rounded-2xl text-accent"
            >
              {APPROVED_BRANDS.map((b) => (
                <option key={b.id} value={b.name}>
                  {b.name}
                </option>
              ))}
              <option value="Any Approved Brand">Any Approved Brand</option>
            </select>
          </div>

          <div>
            <label htmlFor="cf-quantity" className="block font-medium mb-2">
              Quantity in tons (optional)
            </label>
            <input
              id="cf-quantity"
              name="quantity"
              autoComplete="off"
              inputMode="decimal"
              type="text"
              value={formData.quantity}
              onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
              placeholder="15"
              className="w-full px-4 py-3 bg-field rounded-2xl text-accent placeholder-steel-600"
            />
          </div>
        </div>

        <div>
          <label htmlFor="cf-location" className="block font-medium mb-2">
            Delivery location (optional)
          </label>
          <input
            id="cf-location"
            name="location"
            autoComplete="off"
            type="text"
            value={formData.location}
            onChange={(e) => setFormData({ ...formData, location: e.target.value })}
            placeholder="Ammapet, Salem"
            className="w-full px-4 py-3 bg-field rounded-2xl text-accent placeholder-steel-600"
          />
        </div>

        <div>
          <label htmlFor="cf-message" className="block font-medium mb-2">
            Sizes, dates, anything else (optional)
          </label>
          <textarea
            id="cf-message"
            name="message"
            autoComplete="off"
            rows={3}
            value={formData.message}
            onChange={(e) => setFormData({ ...formData, message: e.target.value })}
            placeholder="12 mm and 16 mm, by next Friday, with test certificates"
            className="w-full px-4 py-3 bg-field rounded-2xl text-accent placeholder-steel-600"
          />
        </div>

        <Button type="submit" variant="secondary" size="lg" className="w-full justify-center">
          <Send aria-hidden="true" className="w-4 h-4 mr-2" />
          <span>Continue in WhatsApp</span>
        </Button>
      </form>
    </div>
  );
}
