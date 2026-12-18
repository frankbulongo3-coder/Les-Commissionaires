import { Request, Response } from 'express';
import { uuidv4 } from '../utils/uuid';
import { db } from '../db';
import { AuthenticatedRequest } from '../middleware/auth';
import { City, Neighborhood } from '../types';

export class GeographyController {
  public static getProvinces(req: Request, res: Response): void {
    const data = db.getData();
    res.json({ success: true, provinces: data.provinces || [] });
  }

  public static getCities(req: Request, res: Response): void {
    const data = db.getData();
    const province = typeof req.query.province === 'string' ? req.query.province.toLowerCase() : '';
    const provinceId = typeof req.query.province_id === 'string' ? req.query.province_id : '';
    const type = typeof req.query.type === 'string' ? req.query.type : '';
    let cities = data.cities.filter(c => c.is_active);
    if (provinceId) cities = cities.filter(c => c.province_id === provinceId);
    if (province) {
      cities = cities.filter(c =>
        c.province.toLowerCase() === province ||
        (c.province_id || '').toLowerCase() === province
      );
    }
    if (type) cities = cities.filter(c => c.type === type);
    res.json({ success: true, cities });
  }

  public static getCommunes(req: Request, res: Response): void {
    const data = db.getData();
    const cityId = String(req.params.cityId || req.query.city_id || '');
    let list = data.communes || [];
    if (cityId) list = list.filter(c => c.city_id === cityId);
    res.json({ success: true, communes: list });
  }

  public static getNeighborhoods(req: Request, res: Response): void {
    const cityId = String(req.params.cityId || req.query.city_id || '');
    const communeId = typeof req.query.commune_id === 'string' ? req.query.commune_id : '';
    const data = db.getData();
    let list = data.neighborhoods;
    if (cityId) list = list.filter(n => n.city_id === cityId);
    if (communeId) list = list.filter(n => n.commune_id === communeId);
    res.json({ success: true, neighborhoods: list });
  }

  public static createCity(req: AuthenticatedRequest, res: Response): void {
    const { name, province, province_id, country, latitude, longitude, type } = req.body;
    if (!name || !province) {
      res.status(400).json({ success: false, error: 'Nom et province requis' });
      return;
    }

    const data = db.getData();
    const newCity: City = {
      id: uuidv4(),
      name,
      province,
      ...(province_id ? { province_id } : {}),
      country: country || 'RD Congo',
      latitude: parseFloat(latitude || '0'),
      longitude: parseFloat(longitude || '0'),
      is_active: true,
      type: type === 'territoire' ? 'territoire' : 'ville'
    };

    data.cities.push(newCity);
    db.save(data);

    res.status(201).json({ success: true, city: newCity });
  }

  public static createNeighborhood(req: AuthenticatedRequest, res: Response): void {
    const { city_id, name, commune, commune_id, is_popular, type } = req.body;
    if (!city_id || !name || !commune) {
      res.status(400).json({ success: false, error: 'city_id, name et commune requis' });
      return;
    }

    const data = db.getData();
    const newNeigh: Neighborhood = {
      id: uuidv4(),
      city_id,
      name,
      commune,
      ...(commune_id ? { commune_id } : {}),
      ...(type ? { type } : {}),
      is_popular: is_popular === true || is_popular === 'true'
    };

    data.neighborhoods.push(newNeigh);
    db.save(data);

    res.status(201).json({ success: true, neighborhood: newNeigh });
  }
}
