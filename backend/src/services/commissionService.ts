import { CommissionCalculation, Currency } from '../types';

export class CommissionService {
  /**
   * Calculate detailed commercial commission according to DRC standards
   */
  public static calculate(
    listingType: 'property' | 'vehicle' | 'booking',
    transactionType: string,
    amount: number,
    currency: Currency = 'USD'
  ): CommissionCalculation {
    let ratePercentage = 0;
    let fixedFee = 0;
    let platformPercentage = 40; // Default 40% agency, 60% commissionnaire

    if (listingType === 'booking') {
      if (transactionType === 'property_visit') {
        fixedFee = 10;
        platformPercentage = 30; // 30% platform, 70% agent
      } else if (transactionType === 'vehicle_inspection') {
        fixedFee = 15;
        platformPercentage = 30;
      } else if (transactionType === 'test_drive') {
        fixedFee = 10;
        platformPercentage = 30;
      }
    } else if (listingType === 'property') {
      if (transactionType === 'sale') {
        ratePercentage = 5.0; // 5% standard sale commission
      } else {
        ratePercentage = 8.33; // ~ 1 month equivalent over annual lease
      }
    } else if (listingType === 'vehicle') {
      if (transactionType === 'sale') {
        ratePercentage = 3.5; // 3.5% auto brokerage
      } else {
        ratePercentage = 10.0; // 10% vehicle rental
      }
    }

    let totalCommission = 0;
    let rateApplied = '';

    if (fixedFee > 0) {
      totalCommission = fixedFee;
      rateApplied = `Forfaitaire: ${fixedFee} ${currency}`;
    } else {
      totalCommission = Math.round(amount * (ratePercentage / 100) * 100) / 100;
      rateApplied = `${ratePercentage}% du montant de la transaction`;
    }

    const platformAmount = Math.round(totalCommission * (platformPercentage / 100) * 100) / 100;
    const agentAmount = Math.round((totalCommission - platformAmount) * 100) / 100;
    const sellerProceeds = listingType === 'booking' ? 0 : Math.round((amount - totalCommission) * 100) / 100;

    return {
      listing_type: listingType,
      transaction_type: transactionType,
      total_amount: amount,
      total_commission: totalCommission,
      platform_amount: platformAmount,
      agent_amount: agentAmount,
      seller_proceeds: sellerProceeds,
      currency,
      rate_applied: rateApplied
    };
  }
}
