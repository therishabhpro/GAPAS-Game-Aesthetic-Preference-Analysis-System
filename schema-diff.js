const fs = require('fs');

const userList = `content_subject_matter
content_objects_present
content_setting_type
content_symbolic_elements
colour_dominant_hue
colour_saturation
colour_value
colour_temperature
colour_harmony
colour_palette_description
colour_emphasis
colour_atmospheric_perspective
colour_realism_effect
light_source_type
light_direction
light_time_of_day
light_shadow_presence
light_mood
light_contrast
light_highlight_subject
spatial_composition_type
spatial_focal_point
spatial_depth_layers
spatial_horizon_position
spatial_camera_angle
spatial_foreground_elements
spatial_background_elements
spatial_density
spatial_volumes_arrangement
spatial_line_character
spatial_rhythm
spatial_viewer_power_relation
spatial_engagement_angle
spatial_distance_intimacy
spatial_focalizer
expressive_mood_aesthetic
expressive_visual_tension
expressive_narrative_suggestion
comp_subject_placement
comp_golden_ratio
comp_leading_lines
comp_frame_within_frame
comp_symmetry_level
comp_pattern_texture
comp_subject_count
comp_directional_flow
comp_juxtaposition
comp_diagonal_tension
comp_figure_ground_contrast
raw_description
compositional_rating
shot_distance
shot_focus
screen_frame
overall_aesthetic_rating
evoked_memory_association
evoked_memory_association_percentage_relavant_to_screenshot`.split('\n').map(x=>x.trim());

const content = fs.readFileSync('lib/schema/dataset-schema.ts', 'utf8');
const existingFields = [];
const regex = /name:\s*"([a-zA-Z0-9_]+)"/g;
let match;
while ((match = regex.exec(content)) !== null) {
  existingFields.push(match[1]);
}

console.log('User list count:', userList.length);
console.log('Existing count:', existingFields.length);
console.log('Missing in existing:');
userList.filter(f => !existingFields.includes(f)).forEach(f => console.log(' - ' + f));
console.log('Extra in existing:');
existingFields.filter(f => !userList.includes(f)).forEach(f => console.log(' - ' + f));
