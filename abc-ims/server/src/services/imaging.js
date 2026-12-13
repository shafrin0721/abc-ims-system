// Imaging service: upload, classification, retrieval of medical images.
const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const store = require('../store');
const bus = require('../events');
const patients = require('./patients');
const workflow = require('./workflow');
const { auth, allow } = require('../middleware/auth');

const MODALITIES = ['MRI', 'CT', 'X-ray'];
const DISEASES = ['Lung cancer', 'Brain cancer', 'Breast cancer', 'Fracture', 'Pneumonia', 'Stroke', 'Other'];
const UPLOAD_DIR = process.env.IMS_UPLOAD_DIR || path.join(__dirname, '..', '..', 'uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
const bad = (msg, status = 400) => Object.assign(new Error(msg), { status });

const ALLOWED = /\.(png|jpe?g|gif|webp|bmp|dcm)$/i;
const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (req, file, cb) => ALLOWED.test(file.originalname) ? cb(null, true) : cb(bad('Only PNG, JPG, GIF, WEBP, BMP or DICOM (.dcm) files are accepted')),
});
const getImage = (id) => store.get().images.find(i => i.id === +id);
const strip = ({ storedName, ...rest }) => rest;

const router = express.Router();
router.use(auth);
router.get('/meta', (req, res) => res.json({ modalities: MODALITIES, diseases: DISEASES }));
router.get('/', (req, res) => {
  let rows = store.get().images.slice();
  if (req.query.patientId) rows = rows.filter(i => i.patientId === +req.query.patientId);
  if (req.query.modality) rows = rows.filter(i => i.modality === req.query.modality);
  if (req.query.disease) rows = rows.filter(i => i.disease === req.query.disease);
  rows.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
  res.json(rows.map(strip));
});
router.post('/', allow('admin', 'radiologist', 'doctor'), upload.single('file'), (req, res, next) => {
  const cleanup = () => req.file && fs.rm(req.file.path, () => {});
  try {
    if (!req.file) throw bad('An image file is required');
    const { patientId, modality, disease, notes = '' } = req.body;
    if (!patients.getPatient(patientId)) throw bad('Patient not found', 404);
    if (!MODALITIES.includes(modality)) throw bad(`Modality must be one of: ${MODALITIES.join(', ')}`);
    if (!DISEASES.includes(disease)) throw bad(`Disease type must be one of: ${DISEASES.join(', ')}`);
    const img = {
      id: store.nextId('images'), patientId: +patientId, modality, disease, notes: String(notes).slice(0, 500),
      originalName: req.file.originalname, mime: req.file.mimetype, size: req.file.size, storedName: req.file.filename,
      uploadedBy: req.user.username, uploadedAt: new Date().toISOString(),
    };
    store.get().images.push(img); store.save();
    workflow.recordTask({ type: 'UPLOAD', patientId: img.patientId, user: req.user, imageId: img.id, modality, note: `${modality} / ${disease}` });
    res.status(201).json(strip(img));
  } catch (e) { cleanup(); next(e); }
});
router.put('/:id/classify', allow('admin', 'radiologist', 'doctor'), (req, res, next) => {
  const img = getImage(req.params.id); if (!img) return next(bad('Image not found', 404));
  const { modality, disease } = req.body || {};
  if (modality && !MODALITIES.includes(modality)) return next(bad('Invalid modality'));
  if (disease && !DISEASES.includes(disease)) return next(bad('Invalid disease type'));
  Object.assign(img, { modality: modality || img.modality, disease: disease || img.disease }); store.save();
  workflow.recordTask({ type: 'CLASSIFY', patientId: img.patientId, user: req.user, imageId: img.id, note: `${img.modality} / ${img.disease}` });
  res.json(strip(img));
});
router.get('/:id/file', (req, res, next) => {
  const img = getImage(req.params.id); if (!img) return next(bad('Image not found', 404));
  bus.emit('audit', { actor: req.user.username, actorRole: req.user.role, action: 'READ', entity: 'image', entityId: img.id });
  res.type(img.mime || 'application/octet-stream').sendFile(path.join(UPLOAD_DIR, img.storedName));
});
router.delete('/:id', allow('admin'), (req, res, next) => {
  const d = store.get(); const img = getImage(req.params.id); if (!img) return next(bad('Image not found', 404));
  if (d.reports.some(r => r.imageId === img.id && r.status === 'CONFIRMED')) return next(bad('Image is referenced by a confirmed report', 409));
  d.images = d.images.filter(i => i.id !== img.id); d.reports = d.reports.filter(r => r.imageId !== img.id); store.save();
  fs.rm(path.join(UPLOAD_DIR, img.storedName), () => {});
  bus.emit('audit', { actor: req.user.username, actorRole: req.user.role, action: 'DELETE', entity: 'image', entityId: img.id });
  res.json({ deleted: img.id });
});

module.exports = { router, getImage, MODALITIES, DISEASES };
