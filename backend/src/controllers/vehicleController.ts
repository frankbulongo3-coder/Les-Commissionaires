import { Request, Response } from 'express';
import { uuidv4 } from '../utils/uuid';
import { db } from '../db';
import { VehicleListing } from '../types';
import { AuthenticatedRequest } from '../middleware/auth';
import { pickAllowedFields } from '../utils/securityRules';

export class VehicleController {
  public static getAll(req: AuthenticatedRequest, res: Response): void {
    try {
      const data = db.getData();
      let vehicles = [...data.vehicles];

      const {
        city,
        brand,
        model,
        year,
        category,
        transaction_type,
        condition,
        transmission,
        fuel_type,
        document,
        min_price,
        max_price,
        is_verified,
        status,
        search,
        sort,
        page = '1',
        limit = '20'
      } = req.query;

      // Filter by status: public only sees published
      const isAdmin = req.user?.roles.some(r => ['admin', 'super_admin'].includes(r));
      if (!isAdmin) {
        if (req.user) {
          vehicles = vehicles.filter(
            v => v.status === 'published' || v.seller_id === req.user!.id || v.assigned_agent_id === req.user!.id
          );
        } else {
          vehicles = vehicles.filter(v => v.status === 'published');
        }
      } else if (status) {
        vehicles = vehicles.filter(v => v.status === status);
      }

      // City filter
      if (city) {
        const cityRecord = data.cities.find(c => c.name.toLowerCase() === (city as string).toLowerCase() || c.id === city);
        if (cityRecord) {
          vehicles = vehicles.filter(v => v.city_id === cityRecord.id);
        }
      }

      // Brand filter
      if (brand) {
        vehicles = vehicles.filter(v => v.brand.toLowerCase() === (brand as string).toLowerCase());
      }

      // Model filter
      if (model) {
        vehicles = vehicles.filter(v => v.model.toLowerCase().includes((model as string).toLowerCase()));
      }

      // Year filter
      if (year) {
        vehicles = vehicles.filter(v => v.year >= parseInt(year as string, 10));
      }

      // Category filter
      if (category) {
        vehicles = vehicles.filter(v => v.category === category);
      }

      // Transaction type
      if (transaction_type) {
        vehicles = vehicles.filter(v => v.transaction_type === transaction_type);
      }

      // Condition filter
      if (condition) {
        vehicles = vehicles.filter(v => v.condition === condition);
      }

      // Transmission
      if (transmission) {
        vehicles = vehicles.filter(v => v.transmission === transmission);
      }

      // Fuel type
      if (fuel_type) {
        vehicles = vehicles.filter(v => v.fuel_type === fuel_type);
      }

      // Document available filter (carte_rose, declaration, plaque)
      if (document) {
        const docKey = String(document).toLowerCase();
        vehicles = vehicles.filter(v =>
          Array.isArray(v.documents_available) &&
          v.documents_available.some(d => d.toLowerCase() === docKey)
        );
      }

      // Price
      if (min_price) {
        vehicles = vehicles.filter(v => v.price >= parseFloat(min_price as string));
      }
      if (max_price) {
        vehicles = vehicles.filter(v => v.price <= parseFloat(max_price as string));
      }

      if (is_verified === 'true') {
        vehicles = vehicles.filter(v => v.is_verified);
      }

      // Keyword search
      if (search) {
        const term = (search as string).toLowerCase();
        vehicles = vehicles.filter(
          v =>
            v.brand.toLowerCase().includes(term) ||
            v.model.toLowerCase().includes(term) ||
            v.title.toLowerCase().includes(term) ||
            v.description.toLowerCase().includes(term)
        );
      }

      // Sorting
      if (sort === 'price_asc') {
        vehicles.sort((a, b) => a.price - b.price);
      } else if (sort === 'price_desc') {
        vehicles.sort((a, b) => b.price - a.price);
      } else {
        vehicles.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      }

      const total = vehicles.length;
      const pageNum = parseInt(page as string, 10) || 1;
      const limitNum = parseInt(limit as string, 10) || 20;
      const paginated = vehicles.slice((pageNum - 1) * limitNum, pageNum * limitNum);

      // Attach seller and agent summaries
      const formatted = paginated.map(v => {
        const cityObj = data.cities.find(c => c.id === v.city_id);
        const neighborhoodObj = data.neighborhoods.find(n => n.id === v.neighborhood_id);
        const seller = data.users.find(u => u.id === v.seller_id);
        const agent = v.assigned_agent_id ? data.users.find(u => u.id === v.assigned_agent_id) : undefined;
        return {
          ...v,
          city_name: cityObj?.name || 'Goma',
          neighborhood_name: neighborhoodObj?.name || '',
          province: v.province || cityObj?.province,
          commune: v.commune || neighborhoodObj?.commune,
          quartier: v.quartier || neighborhoodObj?.name,
          seller: seller ? { id: seller.id, full_name: seller.full_name, phone: seller.phone, avatar_url: seller.avatar_url, kyc_status: seller.kyc_status } : undefined,
          agent: agent ? { id: agent.id, full_name: agent.full_name, phone: agent.phone, avatar_url: agent.avatar_url, bio: agent.bio, kyc_status: agent.kyc_status } : undefined
        };
      });

      res.json({
        success: true,
        total,
        page: pageNum,
        totalPages: Math.ceil(total / limitNum),
        vehicles: formatted
      });
    } catch (error) {
      console.error('Vehicles fetch error:', error);
      res.status(500).json({ success: false, error: 'Erreur lors du chargement des véhicules' });
    }
  }

  public static getById(req: AuthenticatedRequest, res: Response): void {
    try {
      const { id } = req.params;
      const data = db.getData();
      const vehicle = data.vehicles.find(v => v.id === id || v.slug === id);

      if (!vehicle) {
        res.status(404).json({ success: false, error: 'Véhicule introuvable' });
        return;
      }

      vehicle.views_count = (vehicle.views_count || 0) + 1;
      db.save(data);

      const cityObj = data.cities.find(c => c.id === vehicle.city_id);
      const neighborhoodObj = data.neighborhoods.find(n => n.id === vehicle.neighborhood_id);
      const seller = data.users.find(u => u.id === vehicle.seller_id);
      const agent = vehicle.assigned_agent_id ? data.users.find(u => u.id === vehicle.assigned_agent_id) : undefined;

      const fullVehicle = {
        ...vehicle,
        city_name: cityObj?.name || 'Goma',
        neighborhood_name: neighborhoodObj?.name || '',
        province: vehicle.province || cityObj?.province,
        commune: vehicle.commune || neighborhoodObj?.commune,
        quartier: vehicle.quartier || neighborhoodObj?.name,
        seller: seller ? { id: seller.id, full_name: seller.full_name, phone: seller.phone, avatar_url: seller.avatar_url, kyc_status: seller.kyc_status } : undefined,
        agent: agent ? { id: agent.id, full_name: agent.full_name, phone: agent.phone, avatar_url: agent.avatar_url, bio: agent.bio, kyc_status: agent.kyc_status } : undefined
      };

      const similar = data.vehicles
        .filter(v => v.id !== vehicle.id && v.brand === vehicle.brand && v.status === 'published')
        .slice(0, 3);

      res.json({
        success: true,
        vehicle: fullVehicle,
        similar
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur lors de la consultation du véhicule' });
    }
  }

  public static create(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const data = db.getData();
      const body = req.body;

      if (!body.brand || !body.model || !body.year || !body.price || !body.city_id) {
        res.status(400).json({ success: false, error: 'Marque, modèle, année, prix et ville sont requis' });
        return;
      }

      const cityObj = data.cities.find(c => c.id === body.city_id);
      if (!cityObj) {
        res.status(400).json({ success: false, error: 'Ville ou territoire invalide' });
        return;
      }
      let neighborhoodObj = data.neighborhoods.find(n => n.id === body.neighborhood_id);
      if (!neighborhoodObj) {
        neighborhoodObj = data.neighborhoods.find(n => n.city_id === body.city_id);
      }
      if (neighborhoodObj && neighborhoodObj.city_id !== body.city_id) {
        res.status(400).json({ success: false, error: 'Le quartier sélectionné n’appartient pas à cette ville' });
        return;
      }

      const title = body.title || `${body.brand} ${body.model} ${body.year}`;
      const slugBase = `${body.brand}-${body.model}-${body.year}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '');
      const slug = `${slugBase}-${Date.now().toString().slice(-4)}`;

      const availableAgent = data.users.find(
        u => u.roles.includes('automotive_agent') || u.roles.includes('commissionaire')
      );
      const fallbackAgent = data.users.find(u =>
        u.roles.some(role => ['commissionaire', 'real_estate_agent', 'automotive_agent'].includes(role))
      );
      const assignedAgent = availableAgent?.id || fallbackAgent?.id;

      const newVehicle: VehicleListing = {
        id: uuidv4(),
        seller_id: req.user.id,
        assigned_agent_id: assignedAgent,
        brand: body.brand,
        model: body.model,
        year: parseInt(body.year, 10),
        title,
        slug,
        description: body.description || `${body.brand} ${body.model} en excellent état.`,
        price: parseFloat(body.price),
        currency: body.currency || 'USD',
        category: body.category || 'suv',
        transaction_type: body.transaction_type || 'sale',
        condition: body.condition || 'used',
        mileage_km: parseInt(body.mileage_km || '0', 10),
        transmission: body.transmission || 'automatic',
        fuel_type: body.fuel_type || 'petrol',
        documents_available: Array.isArray(body.documents_available) ? body.documents_available : [],
        engine_capacity_cc: body.engine_capacity_cc ? parseInt(body.engine_capacity_cc, 10) : undefined,
        color: body.color || 'Noir',
        seating_capacity: parseInt(body.seating_capacity || '5', 10),
        registration_number: body.registration_number,
        city_id: body.city_id,
        neighborhood_id: neighborhoodObj?.id || body.neighborhood_id || '',
        province: cityObj.province,
        commune: neighborhoodObj?.commune || body.commune,
        quartier: neighborhoodObj?.name || body.quartier,
        avenue: typeof body.avenue === 'string' ? body.avenue.trim() : undefined,
        status: req.user.roles.includes('admin') ? 'published' : 'published',
        is_featured: false,
        is_verified: req.user.kyc_status === 'verified',
        inspection_fee: parseFloat(body.inspection_fee || '15'),
        test_drive_fee: parseFloat(body.test_drive_fee || '10'),
        views_count: 0,
        images: Array.isArray(body.images) && body.images.length > 0 ? body.images : [
          'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=1200&q=80'
        ],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      data.vehicles.unshift(newVehicle);

      data.audit_logs.unshift({
        id: uuidv4(),
        user_id: req.user.id,
        user_name: req.user.full_name,
        action: 'VEHICLE_CREATED',
        target_entity: 'vehicles',
        target_id: newVehicle.id,
        details: { brand: newVehicle.brand, model: newVehicle.model, price: newVehicle.price },
        created_at: new Date().toISOString()
      });

      db.save(data);

      res.status(201).json({
        success: true,
        message: 'Annonce automobile publiée avec succès',
        vehicle: newVehicle
      });
    } catch (error) {
      console.error('Vehicle creation error:', error);
      res.status(500).json({ success: false, error: 'Erreur lors de la création du véhicule' });
    }
  }

  public static update(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const { id } = req.params;
      const data = db.getData();
      const vehicle = data.vehicles.find(v => v.id === id);

      if (!vehicle) {
        res.status(404).json({ success: false, error: 'Véhicule introuvable' });
        return;
      }

      const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r));
      if (!isAdmin && vehicle.seller_id !== req.user.id && vehicle.assigned_agent_id !== req.user.id) {
        res.status(403).json({ success: false, error: 'Action non autorisée' });
        return;
      }

      if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        res.status(400).json({ success: false, error: 'Données de mise à jour invalides' });
        return;
      }

      const mutableFields: (keyof VehicleListing)[] = [
        'brand', 'model', 'year', 'title', 'description', 'price', 'currency',
        'category', 'transaction_type', 'condition', 'mileage_km', 'transmission',
        'fuel_type', 'engine_capacity_cc', 'color', 'seating_capacity',
        'registration_number', 'documents_available', 'city_id', 'neighborhood_id',
        'inspection_fee', 'test_drive_fee', 'images', 'province', 'commune', 'quartier', 'avenue'
      ];
      const updates = pickAllowedFields<VehicleListing>(req.body, mutableFields);
      Object.assign(vehicle, updates, { updated_at: new Date().toISOString() });
      db.save(data);

      res.json({
        success: true,
        message: 'Véhicule mis à jour avec succès',
        vehicle
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur lors de la mise à jour' });
    }
  }

  public static delete(req: AuthenticatedRequest, res: Response): void {
    try {
      if (!req.user) {
        res.status(401).json({ success: false, error: 'Non authentifié' });
        return;
      }

      const { id } = req.params;
      const data = db.getData();
      const index = data.vehicles.findIndex(v => v.id === id);

      if (index === -1) {
        res.status(404).json({ success: false, error: 'Véhicule introuvable' });
        return;
      }

      const vehicle = data.vehicles[index];
      const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r));
      if (!isAdmin && vehicle.seller_id !== req.user.id) {
        res.status(403).json({ success: false, error: 'Action non autorisée' });
        return;
      }

      data.vehicles.splice(index, 1);
      db.save(data);

      res.json({ success: true, message: 'Annonce automobile supprimée' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur lors de la suppression' });
    }
  }
}
