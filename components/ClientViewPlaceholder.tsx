/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React from 'react';
import { Box } from 'lucide-react';

interface ClientViewPlaceholderProps {
    viewName: string;
}

const ClientViewPlaceholder: React.FC<ClientViewPlaceholderProps> = ({ viewName }) => {
    return (
        <div className="flex flex-col items-center justify-center h-full p-12">
            <div className="w-full h-full border-2 border-dashed border-white/5 rounded-[3rem] flex flex-col items-center justify-center text-slate-700 space-y-4 text-center">
                <Box className="w-16 h-16 opacity-20" />
                <h3 className="text-xl font-black text-slate-500 capitalize">{viewName} View</h3>
                <p className="text-[10px] font-black uppercase tracking-widest max-w-xs">This feature is currently under construction. Check back soon for updates!</p>
            </div>
        </div>
    );
};

export default ClientViewPlaceholder;
