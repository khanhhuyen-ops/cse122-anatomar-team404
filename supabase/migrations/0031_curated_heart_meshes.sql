begin;

-- Register the group-approved illustrations. The publisher verifies the R2 bytes
-- and records the object key and SHA-256 before the signer allows reads.
insert into public.organ_models (
  id, organ_id, kind, title, path, source_url, author, license, changes, rights_status,
  alt_text, public_use_allowed, status
)
select mesh.id, organ.id, 'model', mesh.title, mesh.path,
  'https://github.com/khanhhuyen-ops/cse122-anatomar-team404/tree/main/assets/models/heart', 'Nhóm AnatomAR · tạo với ChatGPT',
  'Nhóm AnatomAR cho phép công bố trong dự án', 'Hình học giản lược dùng để minh họa các bộ phận của Tim.', 'confirmed',
  mesh.alt_text, true, 'ready'
from (values
  ('asset.heart-part.aorta', 'Động mạch chủ', 'assets/models/heart/aorta.glb', 'Động mạch chủ trong mô hình phân tách Tim.'),
  ('asset.heart-part.pulmonary_artery', 'Động mạch phổi', 'assets/models/heart/pulmonary_artery.glb', 'Động mạch phổi trong mô hình phân tách Tim.'),
  ('asset.heart-part.pulmonary_veins', 'Tĩnh mạch phổi', 'assets/models/heart/pulmonary_veins.glb', 'Tĩnh mạch phổi trong mô hình phân tách Tim.'),
  ('asset.heart-part.superior_vena_cava', 'Tĩnh mạch chủ trên', 'assets/models/heart/superior_vena_cava.glb', 'Tĩnh mạch chủ trên trong mô hình phân tách Tim.'),
  ('asset.heart-part.inferior_vena_cava', 'Tĩnh mạch chủ dưới', 'assets/models/heart/inferior_vena_cava.glb', 'Tĩnh mạch chủ dưới trong mô hình phân tách Tim.'),
  ('asset.heart-part.left_atrium', 'Tâm nhĩ trái', 'assets/models/heart/left_atrium.glb', 'Tâm nhĩ trái trong mô hình phân tách Tim.'),
  ('asset.heart-part.right_atrium', 'Tâm nhĩ phải', 'assets/models/heart/right_atrium.glb', 'Tâm nhĩ phải trong mô hình phân tách Tim.'),
  ('asset.heart-part.left_ventricle_region', 'Vùng tâm thất trái', 'assets/models/heart/left_ventricle_region.glb', 'Vùng tâm thất trái trong mô hình phân tách Tim.'),
  ('asset.heart-part.right_ventricle_region', 'Vùng tâm thất phải', 'assets/models/heart/right_ventricle_region.glb', 'Vùng tâm thất phải trong mô hình phân tách Tim.'),
  ('asset.heart-part.aortic_valve', 'Van động mạch chủ', 'assets/models/heart/aortic_valve.glb', 'Van động mạch chủ trong mô hình phân tách Tim.'),
  ('asset.heart-part.pulmonary_valve', 'Van động mạch phổi', 'assets/models/heart/pulmonary_valve.glb', 'Van động mạch phổi trong mô hình phân tách Tim.'),
  ('asset.heart-part.mitral_valve', 'Van hai lá', 'assets/models/heart/mitral_valve.glb', 'Van hai lá trong mô hình phân tách Tim.'),
  ('asset.heart-part.tricuspid_valve', 'Van ba lá', 'assets/models/heart/tricuspid_valve.glb', 'Van ba lá trong mô hình phân tách Tim.')
) as mesh(id, title, path, alt_text)
left join public.organs organ on organ.id = 'organ.heart'
on conflict (id) do nothing;

commit;
