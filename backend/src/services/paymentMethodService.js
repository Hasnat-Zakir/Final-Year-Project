const { methods: repo } = require('../repositories/bookingRepositories');
const ApiError = require('../utils/ApiError');

const TYPES = ['easypaisa', 'jazzcash', 'bank_transfer'];
const WALLET = /^(\+92|0)3\d{9}$/;
const IBAN = /^PK\d{2}[A-Z]{4}[A-Z0-9]{16}$/;

// Public view: only enabled methods, only the fields a payer needs.
const publicView = ({ type, accountTitle, accountNumber, bankName, iban, branch, instructions, qrImage }) =>
  ({ type, accountTitle, accountNumber, bankName, iban, branch, instructions, qrImage });

async function listPublic() { return (await repo.list({ enabled: true })).map(publicView); }

async function listAll() {
  const have = await repo.list();
  return TYPES.map((t) => have.find((m) => m.type === t) || { type: t, enabled: false });
}

function validateComplete(type, d) {
  const need = (cond, msg) => { if (!cond) throw ApiError.badRequest(msg); };
  need(d.accountTitle?.trim(), 'Account title is required to enable this method');
  need(d.accountNumber?.trim(), 'Account number is required to enable this method');
  if (type === 'bank_transfer') {
    need(d.bankName?.trim(), 'Bank name is required to enable bank transfer');
    if (d.iban) need(IBAN.test(d.iban.replace(/\s/g, '').toUpperCase()), 'IBAN must be a valid Pakistani IBAN (PK + 22 characters)');
  } else {
    need(WALLET.test(d.accountNumber.replace(/[\s-]/g, '')), 'Enter a valid Pakistani mobile number, e.g. 03001234567');
  }
}

async function upsert(type, data) {
  if (!TYPES.includes(type)) throw ApiError.notFound('Unknown payment method');
  const merged = { ...(await repo.findByType(type)), ...data };
  if (data.iban) data.iban = data.iban.replace(/\s/g, '').toUpperCase();
  if (merged.enabled) validateComplete(type, { ...merged, ...data });
  return repo.upsert(type, data);
}

const getEnabled = async (type) => {
  const m = await repo.findByType(type);
  if (!m?.enabled) throw ApiError.badRequest('That payment method is not available');
  return m;
};

module.exports = { listPublic, listAll, upsert, getEnabled, TYPES };
