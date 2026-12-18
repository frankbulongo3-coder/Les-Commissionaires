import { Response } from 'express';
import { db } from '../db';
import { AuthenticatedRequest } from '../middleware/auth';
import { LocationPrivacyService } from '../services/locationPrivacyService';

export class FavoriteController {
  public static toggle(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const { listing_type, listing_id } = req.body;
      if (!listing_type || !listing_id) {
        res.status(400).json({ success: false, error: 'listing_type et listing_id requis' });
        return;
      }

      const data = db.getData();
      const index = data.favorites.findIndex(
        f => f.user_id === req.user!.id && f.listing_type === listing_type && f.listing_id === listing_id
      );

      let isFavorited = false;
      if (index > -1) {
        data.favorites.splice(index, 1);
        isFavorited = false;
      } else {
        data.favorites.push({ user_id: req.user.id, listing_type, listing_id });
        isFavorited = true;
      }

      db.save(data);
      res.json({ success: true, is_favorited: isFavorited });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur favoris' });
    }
  }

  public static getMyFavorites(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const data = db.getData();
      const userFavs = data.favorites.filter(f => f.user_id === req.user!.id);

      const propertyIds = userFavs.filter(f => f.listing_type === 'property').map(f => f.listing_id);
      const vehicleIds = userFavs.filter(f => f.listing_type === 'vehicle').map(f => f.listing_id);

      const properties = data.properties.filter(p => propertyIds.includes(p.id));
      const vehicles = data.vehicles.filter(v => vehicleIds.includes(v.id));

      res.json({
        success: true,
        properties: LocationPrivacyService.sanitizeProperties(properties, req.user),
        vehicles
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur chargement favoris' });
    }
  }
}
