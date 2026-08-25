import type { VLMProvider, VLMResult } from "./types";
import { DATASET_SCHEMA } from "@/lib/schema/dataset-schema";

const realisticValues = {
  content_subject_matter: ["Character", "Landscape", "Vehicle", "Building", "Abstract"],
  content_objects_present: ["Swords, Shields", "Trees, Rocks", "Cars, Roads", "Furniture", "None"],
  content_setting_type: ["Indoor", "Outdoor", "Space", "Fantasy", "Urban"],
  content_symbolic_elements: ["Light, Dark", "Cross", "Skull", "None", "Statue"],
  colour_dominant_hue: ["Red", "Blue", "Green", "Yellow", "Monochrome"],
  colour_saturation: ["High", "Medium", "Low", "Desaturated", "Vibrant"],
  colour_value: ["High", "Medium", "Low", "Dark", "Bright"],
  colour_temperature: ["Warm", "Cool", "Neutral", "Mixed", "Extremely Warm"],
  colour_harmony: ["Complementary", "Analogous", "Monochromatic", "Triadic", "Clashing"],
  colour_palette_description: ["Earthy and muted", "Bright and neon", "Dark and gritty", "Pastel", "High contrast"],
  colour_emphasis: ["Subject", "Background", "Foreground", "None", "Center"],
  colour_atmospheric_perspective: ["Strong", "Medium", "Weak", "None", "Exaggerated"],
  colour_realism_effect: ["Realistic", "Stylized", "Cartoon", "Abstract", "Hyper-realistic"],
  light_source_type: ["Natural", "Artificial", "Magical", "Mixed", "None"],
  light_direction: ["Top", "Bottom", "Left", "Right", "Front", "Back"],
  light_time_of_day: ["Morning", "Noon", "Evening", "Night", "Unknown"],
  light_shadow_presence: ["Strong", "Soft", "Harsh", "Minimal", "None"],
  light_mood: ["Dramatic", "Peaceful", "Eerie", "Joyful", "Melancholy"],
  light_contrast: ["High", "Medium", "Low", "Extreme", "Flat"],
  light_highlight_subject: ["Yes", "No", "Partially", "Barely", "Strongly"],
  spatial_composition_type: ["Rule of Thirds", "Centered", "Golden Ratio", "Dynamic", "Chaotic"],
  spatial_focal_point: ["Center", "Off-center", "Foreground", "Background", "None"],
  spatial_depth_layers: ["1", "2", "3", "4", "Multiple"],
  spatial_horizon_position: ["High", "Middle", "Low", "None", "Tilted"],
  spatial_camera_angle: ["High Angle", "Eye Level", "Low Angle", "Dutch Angle", "Top Down"],
  spatial_foreground_elements: ["Present", "Absent", "Obstructive", "Framing", "Minimal"],
  spatial_background_elements: ["Detailed", "Blurred", "Empty", "Busy", "Atmospheric"],
  spatial_density: ["High", "Medium", "Low", "Sparse", "Cluttered"],
  spatial_volumes_arrangement: ["Symmetrical", "Asymmetrical", "Balanced", "Unbalanced", "Random"],
  spatial_line_character: ["Straight", "Curved", "Jagged", "Organic", "Geometric"],
  spatial_rhythm: ["Regular", "Irregular", "Flowing", "Staccato", "None"],
  spatial_viewer_power_relation: ["Dominant", "Equal", "Submissive", "Detached", "Immersive"],
  spatial_engagement_angle: ["Direct", "Oblique", "Profile", "Over-the-shoulder", "Top-down"],
  spatial_distance_intimacy: ["Intimate", "Personal", "Social", "Public", "Distant"],
  spatial_focalizer: ["Player Character", "Enemy", "Environment", "Object", "None"],
  expressive_mood_aesthetic: ["Tense", "Relaxed", "Awe-inspiring", "Scary", "Serene"],
  expressive_visual_tension: ["High", "Medium", "Low", "None", "Extreme"],
  expressive_narrative_suggestion: ["Conflict", "Exploration", "Dialogue", "Rest", "Action"],
  comp_subject_placement: ["Center", "Left", "Right", "Top", "Bottom"],
  comp_golden_ratio: ["Yes", "No", "Approximate", "N/A", "Strongly"],
  comp_leading_lines: ["Present", "Absent", "Subtle", "Strong", "Multiple"],
  comp_frame_within_frame: ["Yes", "No", "Subtle", "Obvious", "N/A"],
  comp_symmetry_level: ["High", "Medium", "Low", "None", "Perfect"],
  comp_pattern_texture: ["Rough", "Smooth", "Repetitive", "Chaotic", "Organic"],
  comp_subject_count: ["1", "2", "3-5", "Crowd", "None"],
  comp_directional_flow: ["Left to Right", "Right to Left", "Top to Bottom", "Radial", "Static"],
  comp_juxtaposition: ["Light/Dark", "Large/Small", "Organic/Inorganic", "None", "Old/New"],
  comp_diagonal_tension: ["High", "Low", "None", "Medium", "Strong"],
  comp_figure_ground_contrast: ["High", "Medium", "Low", "None", "Extreme"],
  raw_description: [
    "A visually striking scene with strong contrast and deep shadows.",
    "A calm, serene environment with soft lighting and pastel colors.",
    "A chaotic action sequence with dynamic camera angles and motion blur.",
    "A detailed close-up showing intricate textures and realistic lighting.",
    "An expansive landscape demonstrating strong atmospheric perspective."
  ],
  compositional_rating: ["1", "2", "3", "4", "5"],
  shot_distance: ["Close-up", "Medium Shot", "Long Shot", "Extreme Close-up", "Wide"],
  shot_focus: ["Sharp", "Soft", "Deep", "Shallow", "Out of focus"],
  screen_frame: ["Full", "Cropped", "Letterboxed", "Pillarboxed", "Windowed"],
  overall_aesthetic_rating: [6.0, 7.5, 8.0, 5.5, 9.0],
  recognized_aesthetic_reference: [
    "The Starry Night\nVincent van Gogh\nContains swirling cloud structures and an expressive rhythm similar to the painting.",
    "Mona Lisa\nLeonardo da Vinci\nFeatures a subject with an enigmatic expression against a distant landscape.",
    "David\nMichelangelo\nDemonstrates idealized proportions and a strong contrapposto stance.",
    "The Great Wave off Kanagawa\nKatsushika Hokusai\nShows dynamic, sweeping curves and strong contrast resembling the woodblock print.",
    "No significant match found with any recognized artwork, sculpture, architecture or historically significant aesthetic reference."
  ],
  reference_similarity_percentage: ["91", "82", "67", "45", "0"]
};

export class MockAnalysisService implements VLMProvider {
  readonly name = "mock-analysis-service";

  async analyze(imageUrl: string, prompt: string): Promise<VLMResult> {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 1500));

    const data: Record<string, string | number> = {};
    
    // Generate realistic values for every predefined field
    for (const field of DATASET_SCHEMA) {
      const options = realisticValues[field.name as keyof typeof realisticValues] || ["Value A", "Value B", "Value C"];
      const randomValue = options[Math.floor(Math.random() * options.length)];
      data[field.name] = randomValue;
    }

    const rawResponse = JSON.stringify(data, null, 2);

    return {
      success: true,
      data,
      rawResponse,
      tokenUsage: {
        input: 1500,
        output: 350
      }
    };
  }
}
