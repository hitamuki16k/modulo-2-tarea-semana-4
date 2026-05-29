const mongoose = require('mongoose');

const modSchema = new mongoose.Schema({
  nombre: {
    type: String,
    required: [true, 'El nombre del mod es obligatorio'],
    trim: true,
    maxlength: [100, 'El nombre no puede exceder 100 caracteres']
  },
  autor: {
    type: String,
    required: [true, 'El autor del mod es obligatorio'],
    trim: true,
    maxlength: [100, 'El autor no puede exceder 100 caracteres']
  },
  categoria: {
    type: String,
    required: [true, 'La categoría es obligatoria'],
    enum: ['Skin', 'Vehículos', 'Armas', 'Mapas']
  },
  url: {
    type: String,
    trim: true,
    default: ''
  },
  descripcion: {
    type: String,
    trim: true,
    maxlength: [500, 'La descripción no puede exceder 500 caracteres'],
    default: ''
  },
  imagenes: {
    type: [String],
    default: []
  },
  creador: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  fechaRegistro: {
    type: Date,
    default: Date.now
  }
});

// Índice para búsquedas más rápidas
modSchema.index({ nombre: 'text', autor: 'text' });

module.exports = mongoose.model('Mod', modSchema);
