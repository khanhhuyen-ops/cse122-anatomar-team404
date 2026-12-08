// Paired shapes share a catalog entry when the catalog describes both sides together.
export const atlasOrganIds = {
  skin: 'tissue.skin', skull: 'bone.cranium', spine: 'bone.vertebral-column', rib: 'bone.rib',
  humerus: 'bone.humerus', radius: 'bone.radius', ulna: 'bone.ulna', femur: 'bone.femur',
  tibia: 'bone.tibia', fibula: 'bone.fibula', deltoid: 'muscle.deltoid', biceps: 'muscle.biceps-brachii',
  quadriceps: 'muscle.quadriceps', calf: 'muscle.gastrocnemius', brain: 'organ.brain',
  spinal_cord: 'structure.spinal-cord', trachea: 'organ.trachea', right_lung: 'organ.lung-right',
  left_lung: 'organ.lung-left', aorta: 'vessel.aorta', heart: 'organ.heart', esophagus: 'organ.esophagus',
  liver: 'organ.liver', stomach: 'organ.stomach', gallbladder: 'organ.gallbladder', pancreas: 'organ.pancreas',
  large_intestine: 'organ.large-intestine', small_intestine: 'organ.small-intestine',
  right_kidney: 'organ.kidney-right', left_kidney: 'organ.kidney-left', right_ureter: 'organ.ureter',
  left_ureter: 'organ.ureter', bladder: 'organ.bladder', pituitary: 'organ.pituitary',
  thyroid: 'organ.thyroid', right_adrenal: 'organ.adrenal', left_adrenal: 'organ.adrenal',
  spleen: 'organ.spleen', thymus: 'organ.thymus', lymph: 'structure.lymph-node'
};

export const svgRegionIds = new Set(Object.values(atlasOrganIds));
