const assert = require('node:assert/strict');
const { test } = require('node:test');
const { db } = require('../dist/db/index.js');
const { OfferController } = require('../dist/controllers/offerController.js');
const { MessagingController } = require('../dist/controllers/messagingController.js');

const timestamp = '2026-12-15T12:00:00.000Z';

const makeUser = (id, roles) => ({
  id,
  email: `${id}@example.cd`,
  phone: '+243999228985',
  avatar_url: `/uploads/${id}.jpg`,
  password_hash: 'x',
  full_name: id,
  city: 'Goma',
  preferred_language: 'fr',
  preferred_currency: 'USD',
  kyc_status: 'verified',
  is_active: true,
  roles,
  created_at: timestamp,
  updated_at: timestamp
});

const fixture = () => {
  const buyer = makeUser('buyer-1', ['customer']);
  const owner = makeUser('owner-1', ['property_owner']);
  const agent = makeUser('agent-1', ['commissionaire', 'real_estate_agent']);
  return {
    users: [buyer, owner, agent],
    properties: [{
      id: 'prop-1',
      owner_id: owner.id,
      assigned_agent_id: agent.id,
      title: 'Maison test',
      price: 15000,
      currency: 'USD',
      images: [],
      city_name: 'Goma',
      status: 'published'
    }],
    vehicles: [],
    offers: [],
    bookings: [],
    conversations: [{
      id: 'conv-1',
      listing_type: 'property',
      listing_id: 'prop-1',
      participant1_id: buyer.id,
      participant2_id: agent.id,
      participant1_name: buyer.full_name,
      participant2_name: agent.full_name,
      listing_title: 'Maison test',
      last_message: 'Bonjour',
      last_message_at: timestamp,
      created_at: timestamp
    }, {
      id: 'conv-owner',
      listing_type: 'property',
      listing_id: 'prop-1',
      participant1_id: buyer.id,
      participant2_id: owner.id,
      participant1_name: buyer.full_name,
      participant2_name: owner.full_name,
      listing_title: 'Maison test',
      last_message: 'Bonjour',
      last_message_at: timestamp,
      created_at: timestamp
    }, {
      id: 'conv-owner-agent',
      listing_type: 'property',
      listing_id: 'prop-1',
      participant1_id: owner.id,
      participant2_id: agent.id,
      participant1_name: owner.full_name,
      participant2_name: agent.full_name,
      listing_title: 'Maison test',
      last_message: 'Bonjour',
      last_message_at: timestamp,
      created_at: timestamp
    }, {
      id: 'conv-unlinked',
      participant1_id: buyer.id,
      participant2_id: owner.id,
      participant1_name: buyer.full_name,
      participant2_name: owner.full_name,
      last_message: 'Votre numéro de téléphone ?',
      last_message_at: timestamp,
      created_at: timestamp
    }],
    messages: [],
    notifications: [],
    settings: {}
  };
};

const makeResponse = () => ({
  statusCode: 200,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  }
});

test('listing conversations expose the price-proposal option to buyers, owners and brokers with a buyer present', () => {
  const originalData = db.getData();
  try {
    db.data = fixture();
    const buyer = db.getData().users.find(user => user.id === 'buyer-1');
    const owner = db.getData().users.find(user => user.id === 'owner-1');
    const agent = db.getData().users.find(user => user.id === 'agent-1');

    const buyerResponse = makeResponse();
    MessagingController.getConversations({ user: buyer, query: {} }, buyerResponse);
    assert.equal(buyerResponse.body.success, true);
    const buyerConversation = buyerResponse.body.conversations.find(conv => conv.id === 'conv-1');
    assert.equal(buyerConversation.can_propose_price, true);
    assert.equal(buyerConversation.listing_currency, 'USD');
    assert.equal(buyerConversation.other_party_avatar_url, '/uploads/agent-1.jpg');

    const agentResponse = makeResponse();
    MessagingController.getConversations({ user: agent, query: {} }, agentResponse);
    const agentConversation = agentResponse.body.conversations.find(conv => conv.id === 'conv-1');
    assert.equal(agentConversation.can_propose_price, true);

    const ownerResponse = makeResponse();
    MessagingController.getConversations({ user: owner, query: {} }, ownerResponse);
    const ownerBuyerConversation = ownerResponse.body.conversations.find(conv => conv.id === 'conv-owner');
    const ownerAgentConversation = ownerResponse.body.conversations.find(conv => conv.id === 'conv-owner-agent');
    const ownerUnlinkedConversation = ownerResponse.body.conversations.find(conv => conv.id === 'conv-unlinked');
    assert.equal(ownerBuyerConversation.can_propose_price, true);
    assert.equal(ownerAgentConversation.can_propose_price, false);
    assert.equal(ownerUnlinkedConversation.can_propose_price, true);
    assert.ok(ownerUnlinkedConversation.proposal_listings.some(listing => listing.listing_id === 'prop-1'));
  } finally {
    db.data = originalData;
  }
});

test('proposing a price in the conversation creates an official offer and an offer chat event', () => {
  const originalData = db.getData();
  const originalSave = db.save;
  db.save = () => {};
  try {
    db.data = fixture();
    const buyer = db.getData().users.find(user => user.id === 'buyer-1');
    const response = makeResponse();
    OfferController.create({
      user: buyer,
      body: {
        listing_type: 'property',
        listing_id: 'prop-1',
        offer_amount: '15000',
        currency: 'USD',
        conversation_id: 'conv-1'
      }
    }, response);

    assert.equal(response.statusCode, 201);
    assert.equal(response.body.success, true);
    assert.equal(response.body.offer.buyer_id, 'buyer-1');
    assert.equal(response.body.offer.seller_id, 'owner-1');
    assert.equal(response.body.offer.agent_id, 'agent-1');
    assert.equal(response.body.offer.initiated_by, 'buyer');

    const data = db.getData();
    const message = data.messages.find(item => item.conversation_id === 'conv-1');
    assert.ok(message);
    assert.equal(message.message_type, 'offer');
    assert.match(message.message_text, /15/);
    assert.equal(data.conversations[0].last_message, message.message_text);
  } finally {
    db.data = originalData;
    db.save = originalSave;
  }
});

test('the owner can send an official price proposal to the buyer from their conversation', () => {
  const originalData = db.getData();
  const originalSave = db.save;
  db.save = () => {};
  try {
    db.data = fixture();
    const owner = db.getData().users.find(user => user.id === 'owner-1');
    const response = makeResponse();
    OfferController.create({
      user: owner,
      body: {
        listing_type: 'property',
        listing_id: 'prop-1',
        offer_amount: '14000',
        currency: 'USD',
        conversation_id: 'conv-owner'
      }
    }, response);
    assert.equal(response.statusCode, 201);
    assert.equal(response.body.offer.buyer_id, 'buyer-1');
    assert.equal(response.body.offer.seller_id, 'owner-1');
    assert.equal(response.body.offer.agent_id, 'agent-1');
    assert.equal(response.body.offer.initiated_by, 'seller');
    const message = db.getData().messages.find(item => item.conversation_id === 'conv-owner');
    assert.equal(message.message_type, 'offer');
    assert.match(message.message_text, /Proposition de prix officielle/);
  } finally {
    db.data = originalData;
    db.save = originalSave;
  }
});

test('the assigned broker can send an official price proposal to the buyer from their conversation', () => {
  const originalData = db.getData();
  const originalSave = db.save;
  db.save = () => {};
  try {
    db.data = fixture();
    const agent = db.getData().users.find(user => user.id === 'agent-1');
    const response = makeResponse();
    OfferController.create({
      user: agent,
      body: {
        listing_type: 'property',
        listing_id: 'prop-1',
        offer_amount: '14500',
        currency: 'USD',
        conversation_id: 'conv-1'
      }
    }, response);
    assert.equal(response.statusCode, 201);
    assert.equal(response.body.offer.buyer_id, 'buyer-1');
    assert.equal(response.body.offer.seller_id, 'owner-1');
    assert.equal(response.body.offer.agent_id, 'agent-1');
    assert.equal(response.body.offer.initiated_by, 'agent');
  } finally {
    db.data = originalData;
    db.save = originalSave;
  }
});

test('the owner cannot propose a price without a buyer conversation', () => {
  const originalData = db.getData();
  const originalSave = db.save;
  db.save = () => {};
  try {
    db.data = fixture();
    const owner = db.getData().users.find(user => user.id === 'owner-1');
    const response = makeResponse();
    OfferController.create({
      user: owner,
      body: {
        listing_type: 'property',
        listing_id: 'prop-1',
        offer_amount: '14000',
        currency: 'USD'
      }
    }, response);
    assert.equal(response.statusCode, 400);
    assert.equal(db.getData().offers.length, 0);
  } finally {
    db.data = originalData;
    db.save = originalSave;
  }
});

test('an unlinked owner-buyer chat can propose a price and then gains its listing context', () => {
  const originalData = db.getData();
  const originalSave = db.save;
  db.save = () => {};
  try {
    db.data = fixture();
    const owner = db.getData().users.find(user => user.id === 'owner-1');
    const response = makeResponse();
    OfferController.create({
      user: owner,
      body: {
        listing_type: 'property',
        listing_id: 'prop-1',
        offer_amount: '14200',
        currency: 'USD',
        conversation_id: 'conv-unlinked'
      }
    }, response);
    assert.equal(response.statusCode, 201);
    assert.equal(response.body.offer.buyer_id, 'buyer-1');
    assert.equal(response.body.offer.initiated_by, 'seller');
    const conversation = db.getData().conversations.find(conv => conv.id === 'conv-unlinked');
    assert.equal(conversation.listing_type, 'property');
    assert.equal(conversation.listing_id, 'prop-1');
    assert.ok(db.getData().messages.some(message => message.conversation_id === 'conv-unlinked'));
  } finally {
    db.data = originalData;
    db.save = originalSave;
  }
});

test('the buyer can accept a seller proposal but the seller cannot accept it for the buyer', () => {
  const originalData = db.getData();
  const originalSave = db.save;
  db.save = () => {};
  try {
    db.data = fixture();
    const owner = db.getData().users.find(user => user.id === 'owner-1');
    const buyer = db.getData().users.find(user => user.id === 'buyer-1');
    const createResponse = makeResponse();
    OfferController.create({
      user: owner,
      body: {
        listing_type: 'property',
        listing_id: 'prop-1',
        offer_amount: '13500',
        currency: 'USD',
        conversation_id: 'conv-owner'
      }
    }, createResponse);
    assert.equal(createResponse.statusCode, 201);
    const offerId = createResponse.body.offer.id;

    const ownerAttempt = makeResponse();
    OfferController.updateStatus({
      user: owner,
      params: { id: offerId },
      body: { status: 'accepted' }
    }, ownerAttempt);
    assert.equal(ownerAttempt.statusCode, 403);
    assert.equal(db.getData().offers.find(offer => offer.id === offerId).status, 'pending');

    const buyerAcceptance = makeResponse();
    OfferController.updateStatus({
      user: buyer,
      params: { id: offerId },
      body: { status: 'accepted' }
    }, buyerAcceptance);
    assert.equal(buyerAcceptance.statusCode, 200);
    assert.equal(db.getData().offers.find(offer => offer.id === offerId).status, 'accepted');
    assert.ok(db.getData().notifications.some(notification => notification.user_id === 'owner-1'));
    assert.ok(db.getData().notifications.some(notification => notification.user_id === 'agent-1'));
  } finally {
    db.data = originalData;
    db.save = originalSave;
  }
});

test('chat messages containing digits remain blocked', () => {
  const response = makeResponse();
  MessagingController.sendMessage({
    user: makeUser('buyer-1', ['customer']),
    body: {
      conversation_id: 'conv-1',
      message_text: 'Appelez-moi au 0999999999'
    }
  }, response);
  assert.equal(response.statusCode, 400);
  assert.match(response.body.error, /interdit/i);
});
