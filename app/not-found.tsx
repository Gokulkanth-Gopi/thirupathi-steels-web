import React from 'react';
import { Button } from '@/components/ui/Button';

export default function NotFound() {
  return (
    <div className="bg-field text-accent">
      <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 min-h-[70vh] flex flex-col items-start justify-center py-20">
        <h1 className="text-4xl md:text-5xl">This page is not in the yard</h1>
        <p className="mt-6 text-lg text-steel-700 max-w-md">The link may be old, or the address mistyped.</p>
        <Button href="/" variant="secondary" size="lg" className="mt-8">
          Go to the homepage
        </Button>
      </div>
    </div>
  );
}
