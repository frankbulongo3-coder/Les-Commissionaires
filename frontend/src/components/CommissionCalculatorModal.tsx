import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { Calculator, X, ArrowRight, ShieldCheck, DollarSign } from 'lucide-react';

interface CommissionCalculatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialType?: 'property' | 'vehicle';
  initialAmount?: number;
}

export const CommissionCalculatorModal: React.FC<CommissionCalculatorModalProps> = ({
  isOpen,
  onClose,
  initialType = 'property',
  initialAmount = 1500
}) => {
  const { formatPrice, currency } = useApp();
  const [listingType, setListingType] = useState<'property' | 'vehicle'>(initialType);
  const [transactionType, setTransactionType] = useState<string>('long_term_rental');
  const [amount, setAmount] = useState<number>(initialAmount);
  const [calcResult, setCalcResult] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const calculate = async () => {
    setLoading(true);
    try {
      const res = await api.commissions.preview({
        listing_type: listingType,
        transaction_type: transactionType,
        amount,
        currency: 'USD'
      });
      if (res.success) {
        setCalcResult(res.calculation);
      }
    } catch {
      // fallback local calculation
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]">
        
        {/* Header - Bright Theme */}
        <div className="p-5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center shadow-xs">
              <Calculator className="w-5 h-5 text-white" />
            </div>
            <div>
              <h3 className="font-black text-slate-900 text-base sm:text-lg">
                Calculateur de Commission Officiel
              </h3>
              <p className="text-xs text-emerald-700 font-semibold">
                Barèmes légaux Cross Pixel &bull; RD Congo
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-200 text-slate-500 hover:text-slate-900 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-4 text-xs sm:text-sm">
          
          {/* Sector selection */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setListingType('property');
                setTransactionType('long_term_rental');
                setCalcResult(null);
              }}
              className={`p-3 rounded-xl border text-center font-bold transition ${
                listingType === 'property'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              IMMOBILIER
            </button>
            <button
              type="button"
              onClick={() => {
                setListingType('vehicle');
                setTransactionType('sale');
                setCalcResult(null);
              }}
              className={`p-3 rounded-xl border text-center font-bold transition ${
                listingType === 'vehicle'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              AUTOMOBILE
            </button>
          </div>

          {/* Transaction Type */}
          <div>
            <label className="font-semibold text-slate-700 block mb-1">
              Type de Transaction
            </label>
            <select
              value={transactionType}
              onChange={e => {
                setTransactionType(e.target.value);
                setCalcResult(null);
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 font-medium"
            >
              {listingType === 'property' ? (
                <>
                  <option value="long_term_rental">Location Immobilière (1 Mois d'équivalent - 8.33%)</option>
                  <option value="sale">Vente Immobilière (Taux légal 5%)</option>
                </>
              ) : (
                <>
                  <option value="sale">Vente Véhicule (Courtage légal 3.5%)</option>
                  <option value="rental">Location Journalière Véhicule (10%)</option>
                </>
              )}
            </select>
          </div>

          {/* Amount Input */}
          <div>
            <label className="font-semibold text-slate-700 block mb-1">
              Montant total de la transaction (USD)
            </label>
            <div className="relative">
              <span className="absolute left-3 top-2.5 font-bold text-slate-400">$</span>
              <input
                type="number"
                value={amount}
                onChange={e => {
                  setAmount(parseFloat(e.target.value) || 0);
                  setCalcResult(null);
                }}
                className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-emerald-600 font-bold text-slate-900 text-base"
              />
            </div>
          </div>

          <button
            onClick={calculate}
            disabled={loading}
            className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-sm transition"
          >
            {loading ? 'Calcul en cours...' : 'Calculer la Répartition'}
          </button>

          {/* Result Breakdown Card */}
          {calcResult && (
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="text-xs font-semibold text-slate-500">Montant de la Transaction :</span>
                <span className="font-black text-slate-900 text-base">{formatPrice(calcResult.total_amount, 'USD')}</span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between items-center bg-white p-2.5 rounded-lg border border-slate-100">
                  <div>
                    <span className="font-bold text-slate-800 block">Commission Globale ({calcResult.rate_applied})</span>
                    <span className="text-[10px] text-slate-400">Total retenu pour les services d'intermédiation</span>
                  </div>
                  <span className="font-black text-emerald-700 text-sm">
                    {formatPrice(calcResult.total_commission, 'USD')}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div className="bg-emerald-50/70 p-2.5 rounded-lg border border-emerald-100 text-emerald-950">
                    <span className="text-[10px] font-semibold text-emerald-700 block uppercase">Part Commissionnaire (60%)</span>
                    <span className="font-black text-sm text-emerald-900">
                      {formatPrice(calcResult.agent_amount, 'USD')}
                    </span>
                    <p className="text-[9px] text-emerald-600 mt-0.5">Versé directement à l’agent</p>
                  </div>

                  <div className="bg-blue-50/70 p-2.5 rounded-lg border border-blue-100 text-blue-950">
                    <span className="text-[10px] font-semibold text-blue-700 block uppercase">Part Plateforme (40%)</span>
                    <span className="font-black text-sm text-blue-900">
                      {formatPrice(calcResult.platform_amount, 'USD')}
                    </span>
                    <p className="text-[9px] text-blue-600 mt-0.5">Garantie & vérification Cross Pixel</p>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-2 border-t border-slate-200">
                  <span className="font-bold text-slate-700">Revenu Net du Propriétaire/Vendeur :</span>
                  <span className="font-black text-slate-900 text-sm">
                    {formatPrice(calcResult.seller_proceeds, 'USD')}
                  </span>
                </div>
              </div>
            </div>
          )}

          <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-emerald-800 text-[11px] flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              La commission n'est exigible qu'après conclusion définitive du contrat de vente ou de bail devant témoins et vérification des titres.
            </span>
          </div>

        </div>
      </div>
    </div>
  );
};
