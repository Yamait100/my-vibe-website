import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from '@/components/ui/badge';
import { Globe } from 'lucide-react';

export default function CountriesDialog({ isOpen, setIsOpen, countries }) {
  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Globe className="w-5 h-5" />
            Countries of Operation ({countries.length})
          </DialogTitle>
          <DialogDescription>
            List of all countries where your group's companies are located.
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-60 mt-4 pr-4">
          <div className="flex flex-wrap gap-2">
            {countries.sort().map(country => (
              <Badge key={country} variant="outline" className="text-base px-3 py-1 bg-slate-50">
                {country}
              </Badge>
            ))}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}