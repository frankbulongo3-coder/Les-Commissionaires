import { Request, Response } from 'express';
import { uuidv4 } from '../utils/uuid';
import { db } from '../db';
import { PropertyListing } from '../types';
import { AuthenticatedRequest } from '../middleware/auth';
import { LocationPrivacyService } from '../services/locationPrivacyService';
import { pickAllowedFields } from '../utils/securityRules';

export class PropertyController {
  public static getAll(req: AuthenticatedRequest, res: Response): void {
    try {
      const data = db.getData();
      let properties = [...data.properties];

      const {
        city,
        neighborhood,
        category,
        transaction_type,
        min_price,
        max_price,
        bedrooms,
        is_furnished,
        has_water,
        has_electricity,
        has_parking,
        is_verified,
        status,
        search,
        sort,
        page = '1',
        limit = '20'
      } = req.query;

      // Filter by status: public only sees published, admin/owner sees their own or all
      const isAdmin = req.user?.roles.some(r => ['admin', 'super_admin'].includes(r));
      if (!isAdmin) {
        if (req.user) {
          properties = properties.filter(
            p => p.status === 'published' || p.owner_id === req.user!.id || p.assigned_agent_id === req.user!.id
          );
        } else {
          properties = properties.filter(p => p.status === 'published');
        }
      } else if (status) {
        properties = properties.filter(p => p.status === status);
      }

      // City filter
      if (city) {
        const cityRecord = data.cities.find(c => c.name.toLowerCase() === (city as string).toLowerCase() || c.id === city);
        if (cityRecord) {
          properties = properties.filter(p => p.city_id === cityRecord.id);
        }
      }

      // Neighborhood filter
      if (neighborhood) {
        const neighRecord = data.neighborhoods.find(n => n.name.toLowerCase() === (neighborhood as string).toLowerCase() || n.id === neighborhood);
        if (neighRecord) {
          const nName = neighRecord.name.toLowerCase();
          properties = properties.filter(p =>
            p.neighborhood_id === neighRecord.id ||
            (p.approximate_address && p.approximate_address.toLowerCase().includes(nName))
          );
        }
      }

      // Category filter
      if (category) {
        properties = properties.filter(p => p.category === category);
      }

      // Transaction type filter
      if (transaction_type) {
        properties = properties.filter(p => p.transaction_type === transaction_type);
      }

      // Price filter
      if (min_price) {
        properties = properties.filter(p => p.price >= parseFloat(min_price as string));
      }
      if (max_price) {
        properties = properties.filter(p => p.price <= parseFloat(max_price as string));
      }

      // Bedrooms
      if (bedrooms) {
        properties = properties.filter(p => p.bedrooms >= parseInt(bedrooms as string, 10));
      }

      // Boolean amenities
      if (is_furnished === 'true') properties = properties.filter(p => p.is_furnished);
      if (has_water === 'true') properties = properties.filter(p => p.has_water);
      if (has_electricity === 'true') properties = properties.filter(p => p.has_electricity);
      if (has_parking === 'true') properties = properties.filter(p => p.has_parking);
      if (is_verified === 'true') properties = properties.filter(p => p.is_verified);

      // Search keyword
      if (search) {
        const term = (search as string).toLowerCase();
        properties = properties.filter(
          p =>
            p.title.toLowerCase().includes(term) ||
            p.description.toLowerCase().includes(term) ||
            p.approximate_address.toLowerCase().includes(term)
        );
      }

      // Sorting
      if (sort === 'price_asc') {
        properties.sort((a, b) => a.price - b.price);
      } else if (sort === 'price_desc') {
        properties.sort((a, b) => b.price - a.price);
      } else {
        // default: newest first
        properties.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      }

      const total = properties.length;
      const pageNum = parseInt(page as string, 10) || 1;
      const limitNum = parseInt(limit as string, 10) || 20;
      const paginated = properties.slice((pageNum - 1) * limitNum, pageNum * limitNum);

      // Apply location privacy (hide exact GPS coordinates unless authorized)
      const sanitized = LocationPrivacyService.sanitizeProperties(paginated, req.user);

      res.json({
        success: true,
        total,
        page: pageNum,
        totalPages: Math.ceil(total / limitNum),
        properties: sanitized
      });
    } catch (error) {
      console.error('Properties fetch error:', error);
      res.status(500).json({ success: false, error: 'Erreur lors du chargement des annonces immobilières' });
    }
  }

  public static getById(req: AuthenticatedRequest, res: Response): void {
    try {
      const { id } = req.params;
      const data = db.getData();
      const property = data.properties.find(p => p.id === id || p.slug === id);

      if (!property) {
        res.status(404).json({ success: false, error: 'Propriété introuvable' });
        return;
      }

      // Increment view count
      property.views_count = (property.views_count || 0) + 1;
      db.save(data);

      const sanitized = LocationPrivacyService.sanitizeProperty(property, req.user);

      // Find similar properties
      const similar = data.properties
        .filter(p => p.id !== property.id && p.city_id === property.city_id && p.status === 'published')
        .slice(0, 3);

      res.json({
        success: true,
        property: sanitized,
        similar: LocationPrivacyService.sanitizeProperties(similar, req.user)
      });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur lors de la consultation de la propriété' });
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

      if (!body.title || !body.description || !body.price || !body.city_id) {
        res.status(400).json({ success: false, error: 'Titre, description, prix et ville sont requis' });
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

      const slugBase = body.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '');
      const slug = `${slugBase}-${Date.now().toString().slice(-4)}`;

      // Assign default agent in the city if not specified
      const availableAgent = data.users.find(
        u => u.roles.includes('commissionaire') && u.city.toLowerCase() === (body.city_name || cityObj.name || 'goma').toLowerCase()
      );
      const fallbackAgent = data.users.find(u =>
        u.roles.some(role => ['commissionaire', 'real_estate_agent', 'automotive_agent'].includes(role))
      );
      const assignedAgent = availableAgent?.id || fallbackAgent?.id;

      const newProperty: PropertyListing = {
        id: uuidv4(),
        owner_id: req.user.id,
        assigned_agent_id: assignedAgent,
        title: body.title,
        slug,
        description: body.description,
        category: body.category || 'apartment',
        transaction_type: body.transaction_type || 'long_term_rental',
        price: parseFloat(body.price),
        currency: body.currency || 'USD',
        city_id: body.city_id,
        neighborhood_id: neighborhoodObj?.id || body.neighborhood_id || '',
        province: cityObj.province,
        commune: neighborhoodObj?.commune || body.commune,
        quartier: neighborhoodObj?.name || body.quartier,
        avenue: typeof body.avenue === 'string' ? body.avenue.trim() : undefined,
        approximate_address: body.approximate_address ||
          [neighborhoodObj?.name, neighborhoodObj?.commune, cityObj.name].filter(Boolean).join(', ') ||
          'Adresse approximative communiquée par l’agence',
        exact_gps_lat: body.exact_gps_lat ? parseFloat(body.exact_gps_lat) : undefined,
        exact_gps_lng: body.exact_gps_lng ? parseFloat(body.exact_gps_lng) : undefined,
        exact_address_details: body.exact_address_details,
        bedrooms: parseInt(body.bedrooms || '0', 10),
        bathrooms: parseInt(body.bathrooms || '0', 10),
        living_rooms: parseInt(body.living_rooms || '1', 10),
        kitchens: parseInt(body.kitchens || '1', 10),
        property_surface_m2: parseFloat(body.property_surface_m2 || '0'),
        land_surface_m2: body.land_surface_m2 ? parseFloat(body.land_surface_m2) : undefined,
        is_furnished: body.is_furnished === true || body.is_furnished === 'true',
        has_water: body.has_water !== false && body.has_water !== 'false',
        has_electricity: body.has_electricity !== false && body.has_electricity !== 'false',
        cash_power_type: body.cash_power_type || 'individual',
        cash_power_shared_count: body.cash_power_type === 'shared' ? Math.max(2, parseInt(body.cash_power_shared_count || '2', 10)) : undefined,
        has_parking: body.has_parking === true || body.has_parking === 'true',
        road_accessibility: body.road_accessibility || 'Accessible en véhicule',
        security_details: body.security_details,
        status: req.user.roles.includes('admin') ? 'published' : 'published', // Direct publication for demo, pending_review in prod
        is_featured: false,
        is_verified: req.user.kyc_status === 'verified',
        visit_fee: parseFloat(body.visit_fee || '10'),
        views_count: 0,
        images: Array.isArray(body.images) && body.images.length > 0 ? body.images : [
          'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1200&q=80'
        ],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      data.properties.unshift(newProperty);

      // Audit log
      data.audit_logs.unshift({
        id: uuidv4(),
        user_id: req.user.id,
        user_name: req.user.full_name,
        action: 'PROPERTY_CREATED',
        target_entity: 'properties',
        target_id: newProperty.id,
        details: { title: newProperty.title, price: newProperty.price },
        created_at: new Date().toISOString()
      });

      db.save(data);

      res.status(201).json({
        success: true,
        message: 'Annonce immobilière enregistrée avec succès',
        property: newProperty
      });
    } catch (error) {
      console.error('Property creation error:', error);
      res.status(500).json({ success: false, error: 'Erreur lors de la création de la propriété' });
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
      const property = data.properties.find(p => p.id === id);

      if (!property) {
        res.status(404).json({ success: false, error: 'Propriété introuvable' });
        return;
      }

      const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r));
      if (!isAdmin && property.owner_id !== req.user.id && property.assigned_agent_id !== req.user.id) {
        res.status(403).json({ success: false, error: 'Vous n’êtes pas autorisé à modifier cette annonce' });
        return;
      }

      if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
        res.status(400).json({ success: false, error: 'Données de mise à jour invalides' });
        return;
      }

      const mutableFields: (keyof PropertyListing)[] = [
        'title', 'description', 'category', 'transaction_type', 'price', 'currency',
        'city_id', 'neighborhood_id', 'approximate_address', 'exact_gps_lat',
        'exact_gps_lng', 'exact_address_details', 'bedrooms', 'bathrooms',
        'living_rooms', 'kitchens', 'property_surface_m2', 'land_surface_m2',
        'is_furnished', 'has_water', 'has_electricity', 'cash_power_type',
        'cash_power_shared_count', 'has_parking', 'road_accessibility',
        'security_details', 'visit_fee', 'images', 'province', 'commune', 'quartier', 'avenue'
      ];
      const updates = pickAllowedFields<PropertyListing>(req.body, mutableFields);
      Object.assign(property, updates, { updated_at: new Date().toISOString() });
      db.save(data);

      res.json({
        success: true,
        message: 'Propriété mise à jour avec succès',
        property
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
      const index = data.properties.findIndex(p => p.id === id);

      if (index === -1) {
        res.status(404).json({ success: false, error: 'Propriété introuvable' });
        return;
      }

      const property = data.properties[index];
      const isAdmin = req.user.roles.some(r => ['admin', 'super_admin'].includes(r));
      if (!isAdmin && property.owner_id !== req.user.id) {
        res.status(403).json({ success: false, error: 'Action non autorisée' });
        return;
      }

      data.properties.splice(index, 1);
      db.save(data);

      res.json({ success: true, message: 'Annonce immobilière supprimée' });
    } catch (error) {
      res.status(500).json({ success: false, error: 'Erreur lors de la suppression' });
    }
  }
}
