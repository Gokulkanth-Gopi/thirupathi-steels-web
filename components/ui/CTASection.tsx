import React from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { BUSINESS_INFO } from '@/lib/constants/business';
import { Phone, MessageCircle } from 'lucide-react';

export interface CTASectionProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
  subtitle?: string;
}

export function CTASection({
  title = 'Ready to Order TMT Steel for Your Project?',
  subtitle = 'Get in touch with our Salem sales and yard dispatch desk for transparent weight slips, authentic mill test certificates, and prompt site delivery.',
  className,
  ...props
}: CTASectionProps) {
  return (
    <div
      className={cn('bg-accent text-white border-2 border-accent-dark shadow-[8px_8px_0_0_#008C84] relative overflow-hidden', className)}
      {...props}
    >
      <div className="hazard-bar" />
      <div className="absolute inset-0 top-[10px] subtle-grid pointer-events-none" />

      <div className="relative z-10 max-w-3xl space-y-4 p-8 sm:p-12">
        <span className="eyebrow text-brand-300">Thirupathi Steels • Salem</span>
        <h2 className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-white">{title}</h2>
        <p className="text-sm sm:text-base text-steel-300 leading-relaxed max-w-2xl">{subtitle}</p>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button href={BUSINESS_INFO.whatsapp.link} variant="whatsapp" size="md">
            <MessageCircle className="w-4 h-4" />
            <span>WhatsApp Enquiry</span>
          </Button>

          <Button href={`tel:${BUSINESS_INFO.phones[0].tel}`} variant="primary" size="md">
            <Phone className="w-4 h-4" />
            <span>Call: {BUSINESS_INFO.phones[0].display}</span>
          </Button>

          <Button
            href="/live-stock"
            variant="outline"
            size="md"
            className="bg-transparent text-white border-white/60 hover:bg-white/10 hover:text-white hover:border-white"
          >
            <span>Check Live Yard Stock</span>
          </Button>
        </div>
      </div>
    </div>
  );
}
