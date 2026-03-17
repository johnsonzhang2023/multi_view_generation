export interface ViewConfig {
  id: string;
  label: string;
  prompt: string;
  gridArea: string;
}

export const VIEWS: ViewConfig[] = [
  { 
    id: 'top', 
    label: '顶图', 
    prompt: 'Generate a 3D render of the exact top view (looking straight down from above) of the product shown in the reference image. The background must be solid white. Completely follow the proportions, shape, and design details of the provided product image. Do not add any extra elements.',
    gridArea: '1 / 2 / 2 / 3'
  },
  { 
    id: 'left45', 
    label: '左45°图', 
    prompt: 'Generate a 3D render of a 45-degree isometric view from the front-left of the product shown in the reference image. The background must be solid white. Completely follow the proportions, shape, and design details of the provided product image. Do not add any extra elements.',
    gridArea: '2 / 1 / 3 / 2'
  },
  { 
    id: 'front', 
    label: '正图', 
    prompt: 'Generate a 3D render of the exact front view (looking straight at the front) of the product shown in the reference image. The background must be solid white. Completely follow the proportions, shape, and design details of the provided product image. Do not add any extra elements.',
    gridArea: '2 / 2 / 3 / 3'
  },
  { 
    id: 'right45', 
    label: '右45°图', 
    prompt: 'Generate a 3D render of a 45-degree isometric view from the front-right of the product shown in the reference image. The background must be solid white. Completely follow the proportions, shape, and design details of the provided product image. Do not add any extra elements.',
    gridArea: '2 / 3 / 3 / 4'
  },
  { 
    id: 'left', 
    label: '左图', 
    prompt: 'Generate a 3D render of the exact left side view of the product shown in the reference image. The background must be solid white. Completely follow the proportions, shape, and design details of the provided product image. Do not add any extra elements.',
    gridArea: '3 / 1 / 4 / 2'
  },
  { 
    id: 'right', 
    label: '右图', 
    prompt: 'Generate a 3D render of the exact right side view of the product shown in the reference image. The background must be solid white. Completely follow the proportions, shape, and design details of the provided product image. Do not add any extra elements.',
    gridArea: '3 / 3 / 4 / 4'
  },
  { 
    id: 'back', 
    label: '背图', 
    prompt: 'Generate a 3D render of the exact back view (looking straight at the back) of the product shown in the reference image. The background must be solid white. Completely follow the proportions, shape, and design details of the provided product image. Do not add any extra elements.',
    gridArea: '4 / 2 / 5 / 3'
  },
  { 
    id: 'bottom', 
    label: '底图', 
    prompt: 'Generate a 3D render of the exact bottom view (looking straight up from below) of the product shown in the reference image. The background must be solid white. Completely follow the proportions, shape, and design details of the provided product image. Do not add any extra elements.',
    gridArea: '5 / 2 / 6 / 3'
  },
];
