const assert = require('node:assert/strict');
const { test } = require('node:test');
const { applyGeographyProvisioning } = require('../dist/utils/geographyProvisioning.js');

test('geography provisioning adds the full DRC hierarchy and keeps listing locations working', () => {
  const data = {
    settings: {},
    provinces: [],
    communes: [],
    cities: [
      {
        id: 'city-beni',
        name: 'Beni',
        province: 'Nord-Kivu',
        country: 'RD Congo',
        latitude: 0.4953,
        longitude: 29.4675,
        is_active: true
      }
    ],
    neighborhoods: [
      { id: 'neigh-volcans', city_id: 'city-goma', name: 'Les Volcans', commune: 'Goma', is_popular: true },
      { id: 'neigh-gombe', city_id: 'city-kinshasa', name: 'Centre / Socimat', commune: 'Gombe', is_popular: true }
    ],
    properties: [
      { id: 'prop-1', city_id: 'city-goma', neighborhood_id: 'neigh-volcans' }
    ],
    vehicles: [
      { id: 'veh-1', city_id: 'city-kinshasa', neighborhood_id: 'neigh-gombe' }
    ]
  };

  const result = applyGeographyProvisioning(data);

  assert.equal(result.applied, true);
  assert.equal(result.provinces, 26);
  assert.equal(result.cities, 179);
  assert.equal(result.communes, 1044);
  assert.equal(result.quartiers, 8717);
  assert.equal(data.provinces.length, 26);
  assert.equal(data.communes.length, 1044);
  assert.equal(data.cities.length, 179);

  // Beni exists both as a territory and as a city; the merge must keep both.
  assert.ok(data.cities.some(city => city.id === 'city-beni' && city.type === 'ville'));
  assert.ok(data.cities.some(city => city.id === 'city-drc-6134' && city.type === 'territoire'));

  // Matching old quartiers are replaced by official ones and listing ids remapped.
  const property = data.properties[0];
  assert.notEqual(property.neighborhood_id, 'neigh-volcans');
  const matchedQuartier = data.neighborhoods.find(n => n.id === property.neighborhood_id);
  assert.equal(matchedQuartier.name, 'Les Volcans');
  assert.equal(matchedQuartier.city_id, 'city-goma');
  assert.equal(property.province, 'Nord-Kivu');

  // A referenced custom quartier that has no official equivalent is preserved.
  assert.equal(data.vehicles[0].neighborhood_id, 'neigh-gombe');
  assert.ok(data.neighborhoods.some(n => n.id === 'neigh-gombe' && n.legacy === true));
  // Unreferenced legacy quartiers are pruned to avoid cluttering selectors.
  assert.equal(data.neighborhoods.filter(n => n.legacy).length, 1);
  assert.equal(data.neighborhoods.length, result.quartiers + 1);
});
