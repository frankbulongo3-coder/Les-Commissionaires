const API_BASE = '/api/v1';

const getAuthHeaders = (): HeadersInit => {
  const token = localStorage.getItem('lc_auth_token');
  const headers: HeadersInit = {
    'Content-Type': 'application/json'
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

const safeJson = async (res: Response) => {
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return {
      success: false,
      error: `Serveur API indisponible (HTTP ${res.status}). Vérifiez que Node.js App est démarré dans cPanel.`
    };
  }
  return res.json();
};

export const api = {
  // Auth
  auth: {
    login: async (body: any) => {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      return safeJson(res);
    },
    register: async (body: any) => {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      return safeJson(res);
    },
    me: async () => {
      const res = await fetch(`${API_BASE}/auth/me`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    updateProfile: async (body: any) => {
      const res = await fetch(`${API_BASE}/auth/profile`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
      });
      return res.json();
    },
    googleStatus: async () => {
      const res = await fetch(`${API_BASE}/auth/google/status`, { cache: 'no-store' });
      return safeJson(res);
    },
    googleExchange: async (code: string) => {
      const res = await fetch(`${API_BASE}/auth/google/exchange`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code })
      });
      return safeJson(res);
    },
    getAdminSetupStatus: async () => {
      const res = await fetch(`${API_BASE}/auth/admin-setup-status`, { cache: 'no-store' });
      return safeJson(res);
    },
    setupAdminOnce: async (
      body: { full_name: string; email: string; phone: string; city: string },
      setupSecret?: string
    ) => {
      const res = await fetch(`${API_BASE}/auth/admin-setup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(setupSecret ? { 'X-Admin-Setup-Secret': setupSecret } : {})
        },
        body: JSON.stringify(body)
      });
      return safeJson(res);
    },
    validateAdminRecovery: async (token: string) => {
      const res = await fetch(`${API_BASE}/auth/admin-recovery/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token })
      });
      return safeJson(res);
    },
    recoverAdmin: async (body: {
      token: string;
      full_name: string;
      email: string;
      phone: string;
      city: string;
    }) => {
      const res = await fetch(`${API_BASE}/auth/admin-recovery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      return safeJson(res);
    }
  },

  // Properties (Immobilier)
  properties: {
    getAll: async (params?: Record<string, string>) => {
      const query = params ? '?' + new URLSearchParams(params).toString() : '';
      const res = await fetch(`${API_BASE}/properties${query}`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    getById: async (id: string) => {
      const res = await fetch(`${API_BASE}/properties/${id}`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    create: async (body: any) => {
      const res = await fetch(`${API_BASE}/properties`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
      });
      return res.json();
    },
    update: async (id: string, body: any) => {
      const res = await fetch(`${API_BASE}/properties/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
      });
      return res.json();
    },
    delete: async (id: string) => {
      const res = await fetch(`${API_BASE}/properties/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });
      return res.json();
    }
  },

  // Vehicles (Automobile)
  vehicles: {
    getAll: async (params?: Record<string, string>) => {
      const query = params ? '?' + new URLSearchParams(params).toString() : '';
      const res = await fetch(`${API_BASE}/vehicles${query}`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    getById: async (id: string) => {
      const res = await fetch(`${API_BASE}/vehicles/${id}`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    create: async (body: any) => {
      const res = await fetch(`${API_BASE}/vehicles`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
      });
      return res.json();
    },
    update: async (id: string, body: any) => {
      const res = await fetch(`${API_BASE}/vehicles/${id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
      });
      return res.json();
    },
    delete: async (id: string) => {
      const res = await fetch(`${API_BASE}/vehicles/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });
      return res.json();
    }
  },

  // Bookings
  bookings: {
    create: async (body: any) => {
      const res = await fetch(`${API_BASE}/bookings`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
      });
      return res.json();
    },
    getMyBookings: async () => {
      const res = await fetch(`${API_BASE}/bookings/my`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    getAgentBookings: async () => {
      const res = await fetch(`${API_BASE}/bookings/agent`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    updateStatus: async (id: string, body: any) => {
      const res = await fetch(`${API_BASE}/bookings/${id}/status`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
      });
      return res.json();
    }
  },

  // Payments
  payments: {
    initiate: async (body: any) => {
      const res = await fetch(`${API_BASE}/payments/initiate`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
      });
      return res.json();
    },
    verify: async (body: any) => {
      const res = await fetch(`${API_BASE}/payments/verify`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
      });
      return res.json();
    },
    submitProof: async (body: { payment_id: string; tx_reference?: string; proof_image_urls?: string[] }) => {
      const res = await fetch(`${API_BASE}/payments/submit-proof`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
      });
      return res.json();
    },
    syncStatus: async (paymentId: string) => {
      const res = await fetch(`${API_BASE}/payments/sync/${paymentId}`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    createCheckout: async (body: { payment_id: string; return_url?: string }) => {
      const res = await fetch(`${API_BASE}/payments/pawapay/checkout`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
      });
      return res.json();
    },
    getHistory: async () => {
      const res = await fetch(`${API_BASE}/payments/history`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    getFinanceSummary: async () => {
      const res = await fetch(`${API_BASE}/payments/finance-summary`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    getGateways: async () => {
      const res = await fetch(`${API_BASE}/payments/gateways`);
      return res.json();
    }
  },

  // Commissions
  commissions: {
    preview: async (params: { listing_type: string; transaction_type: string; amount: number; currency?: string }) => {
      const query = '?' + new URLSearchParams(params as any).toString();
      const res = await fetch(`${API_BASE}/commissions/preview${query}`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    getAgentCommissions: async () => {
      const res = await fetch(`${API_BASE}/commissions/agent`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    getAllCommissions: async () => {
      const res = await fetch(`${API_BASE}/commissions/all`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    updateStatus: async (id: string, status: string) => {
      const res = await fetch(`${API_BASE}/commissions/${id}/status`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ status })
      });
      return res.json();
    }
  },

  // Messaging
  messaging: {
    getConversations: async (scope?: 'all') => {
      const url = scope === 'all'
        ? `${API_BASE}/messages/conversations?scope=all`
        : `${API_BASE}/messages/conversations`;
      const res = await fetch(url, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    getMessages: async (conversationId: string) => {
      const res = await fetch(`${API_BASE}/messages/conversation/${conversationId}`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    sendMessage: async (body: any) => {
      const res = await fetch(`${API_BASE}/messages`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
      });
      return res.json();
    },
    getUnreadCount: async () => {
      const res = await fetch(`${API_BASE}/messages/unread/count`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    getContacts: async () => {
      const res = await fetch(`${API_BASE}/messages/contacts`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    markAsRead: async (conversationId: string) => {
      const res = await fetch(`${API_BASE}/messages/conversation/${conversationId}/read`, {
        method: 'PATCH',
        headers: getAuthHeaders()
      });
      return res.json();
    }
  },

  // Notifications
  notifications: {
    getAll: async () => {
      const res = await fetch(`${API_BASE}/notifications`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    markAsRead: async (id: string) => {
      const res = await fetch(`${API_BASE}/notifications/${id}/read`, {
        method: 'PATCH',
        headers: getAuthHeaders()
      });
      return res.json();
    },
    markAllAsRead: async () => {
      const res = await fetch(`${API_BASE}/notifications/read-all`, {
        method: 'PATCH',
        headers: getAuthHeaders()
      });
      return res.json();
    },
    delete: async (id: string) => {
      const res = await fetch(`${API_BASE}/notifications/${id}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });
      return res.json();
    }
  },

  // Offers
  offers: {
    create: async (body: any) => {
      const res = await fetch(`${API_BASE}/offers`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
      });
      return res.json();
    },
    getMyOffers: async () => {
      const res = await fetch(`${API_BASE}/offers/my`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    updateStatus: async (id: string, body: any) => {
      const res = await fetch(`${API_BASE}/offers/${id}/status`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
      });
      return res.json();
    }
  },

  // Favorites
  favorites: {
    toggle: async (listing_type: 'property' | 'vehicle', listing_id: string) => {
      const res = await fetch(`${API_BASE}/favorites/toggle`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ listing_type, listing_id })
      });
      return res.json();
    },
    getMyFavorites: async () => {
      const res = await fetch(`${API_BASE}/favorites/my`, {
        headers: getAuthHeaders()
      });
      return res.json();
    }
  },

  // Geography
  geography: {
    getProvinces: async () => {
      const res = await fetch(`${API_BASE}/geography/provinces`);
      return res.json();
    },
    getCities: async (params?: { province?: string; province_id?: string; type?: string }) => {
      const query = params ? '?' + new URLSearchParams(
        Object.entries(params).filter(([, value]) => Boolean(value)).map(([key, value]) => [key, String(value)])
      ).toString() : '';
      const res = await fetch(`${API_BASE}/geography/cities${query}`);
      return res.json();
    },
    getCommunes: async (cityId?: string) => {
      const url = cityId ? `${API_BASE}/geography/cities/${cityId}/communes` : `${API_BASE}/geography/communes`;
      const res = await fetch(url);
      return res.json();
    },
    getNeighborhoods: async (cityId?: string, communeId?: string) => {
      let url = cityId ? `${API_BASE}/geography/cities/${cityId}/neighborhoods` : `${API_BASE}/geography/neighborhoods`;
      if (communeId) url += `?commune_id=${encodeURIComponent(communeId)}`;
      const res = await fetch(url);
      return res.json();
    }
  },

  // Admin
  admin: {
    getStats: async () => {
      const res = await fetch(`${API_BASE}/admin/stats`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    moderateProperty: async (id: string, body: any) => {
      const res = await fetch(`${API_BASE}/admin/properties/${id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
      });
      return res.json();
    },
    moderateVehicle: async (id: string, body: any) => {
      const res = await fetch(`${API_BASE}/admin/vehicles/${id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
      });
      return res.json();
    },
    assignAgent: async (body: any) => {
      const res = await fetch(`${API_BASE}/admin/assign-agent`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
      });
      return res.json();
    },
    getUsers: async () => {
      const res = await fetch(`${API_BASE}/admin/users`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    updateUserRoles: async (id: string, body: any) => {
      const res = await fetch(`${API_BASE}/admin/users/${id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
      });
      return res.json();
    },
    getKyc: async () => {
      const res = await fetch(`${API_BASE}/admin/kyc`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    reviewKyc: async (id: string, body: any) => {
      const res = await fetch(`${API_BASE}/admin/kyc/${id}`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
      });
      return res.json();
    },
    getAuditLogs: async () => {
      const res = await fetch(`${API_BASE}/admin/audit-logs`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    sendAnnouncement: async (body: {
      subject: string;
      message: string;
      audience: 'all' | 'clients' | 'agents' | 'owners' | 'admins' | 'user';
      user_id?: string;
    }) => {
      const res = await fetch(`${API_BASE}/admin/announcements`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
      });
      return res.json();
    },
    getCorrelations: async () => {
      const res = await fetch(`${API_BASE}/admin/correlations`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    getConversations: async () => {
      const res = await fetch(`${API_BASE}/admin/conversations`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    getConversationMessages: async (conversationId: string) => {
      const res = await fetch(`${API_BASE}/admin/conversations/${conversationId}/messages`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    getOffers: async () => {
      const res = await fetch(`${API_BASE}/admin/offers`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    getBookings: async () => {
      const res = await fetch(`${API_BASE}/admin/bookings`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    resetUserPassword: async (userId: string, new_password: string) => {
      const res = await fetch(`${API_BASE}/admin/users/${userId}/password`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ new_password })
      });
      return res.json();
    },
    deleteUser: async (userId: string) => {
      const res = await fetch(`${API_BASE}/admin/users/${userId}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });
      return res.json();
    },
    resetZero: async () => {
      const res = await fetch(`${API_BASE}/admin/reset-zero`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ confirm: 'RESET_ALL' })
      });
      return res.json();
    },
    updateSettings: async (body: Record<string, any>) => {
      const res = await fetch(`${API_BASE}/admin/settings`, {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
      });
      return res.json();
    },
    updateOwnProfile: async (body: { full_name?: string; email?: string; phone?: string; password?: string }) => {
      const res = await fetch(`${API_BASE}/admin/profile`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
      });
      return res.json();
    },
    getDbStatus: async () => {
      const res = await fetch(`${API_BASE}/admin/db-status`, {
        headers: getAuthHeaders()
      });
      return res.json();
    },
    connectMysql: async (body: { host: string; port?: number; user: string; password: string; database: string }) => {
      const res = await fetch(`${API_BASE}/admin/db-connect`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
      });
      return res.json();
    }
  },

  // Public Platform Settings (Airtel Money number, Admin support contact)
  settings: {
    getPublic: async () => {
      const res = await fetch(`${API_BASE}/settings/public`);
      return res.json();
    }
  },

  // Real File Upload (Images for Properties & Vehicles)
  uploadImages: async (files: FileList | File[], onProgress?: (percent: number) => void) => {
    const formData = new FormData();
    Array.from(files).forEach(file => {
      formData.append('files', file);
    });
    const token = localStorage.getItem('lc_auth_token');
    return new Promise<any>(resolve => {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE}/upload`);
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.upload.onprogress = event => {
        if (event.lengthComputable && onProgress) {
          onProgress(Math.round((event.loaded / event.total) * 100));
        }
      };
      xhr.onload = () => {
        let data: any = null;
        try {
          data = JSON.parse(xhr.responseText);
        } catch {
          data = null;
        }
        resolve(data || {
          success: false,
          error: `Serveur API indisponible (HTTP ${xhr.status})`
        });
      };
      xhr.onerror = () => resolve({
        success: false,
        error: 'Erreur réseau lors du téléversement des images.'
      });
      xhr.send(formData);
    });
  },

  // Ratings (Property, Broker, Owner)
  ratings: {
    submit: async (body: { target_type: 'property' | 'broker' | 'owner'; target_id: string; score: number; comment?: string }) => {
      const res = await fetch(`${API_BASE}/ratings`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify(body)
      });
      return safeJson(res);
    },
    get: async (targetType: 'property' | 'broker' | 'owner', targetId: string) => {
      const res = await fetch(`${API_BASE}/ratings/${targetType}/${targetId}`);
      return safeJson(res);
    },
    getAllSummary: async () => {
      const res = await fetch(`${API_BASE}/ratings/summary`, {
        headers: getAuthHeaders()
      });
      return safeJson(res);
    }
  }
};
