/**
 * 3D 窗口（#Window_3D）的拖拽与多向缩放
 *
 * 从 terrainData.vue 抽出（第三阶段 3.2-F）：原实现里 Three.js 的相机/渲染器尺寸同步
 * 直接引用页面作用域的 camera1 / renderer1，抽离后改由调用方传入 onResize 回调。
 *
 * 注意：拖拽/缩放手柄只在首次绑定时创建，重复调用（每次重新生成地形都会调一次）
 * 直接返回，否则 header 上的 mousedown 监听会越叠越多。
 */
export const makeDraggableAndResizable = (el, onResize) => {
    if (!el || el._dragResizeBound) return;
    el._dragResizeBound = true;

    // Header for dragging
    const header = el.querySelector('.v_header');
    let isDragging = false;
    let startX, startY, initialLeft, initialTop;

    const onMouseDown = (e) => {
        isDragging = true;
        startX = e.clientX;
        startY = e.clientY;
        initialLeft = el.offsetLeft;
        initialTop = el.offsetTop;
        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
        e.preventDefault(); // Prevent text selection
    };

    const onMouseMove = (e) => {
        if (!isDragging) return;
        const dx = e.clientX - startX;
        const dy = e.clientY - startY;
        el.style.left = `${initialLeft + dx}px`;
        el.style.top = `${initialTop + dy}px`;
        // Removed right/bottom constraints to allow free movement for now
    };

    const onMouseUp = () => {
        isDragging = false;
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
    };

    if (header) {
        header.style.cursor = 'move';
        header.addEventListener('mousedown', onMouseDown);
    }

    // Resizing (Multi-directional)
    const createHandle = (cursor, posStyles, direction) => {
        let h = document.createElement('div');
        h.className = `resize-handle-${direction}`;
        Object.assign(h.style, {
            position: 'absolute', zIndex: '10', cursor: cursor, ...posStyles
        });
        el.appendChild(h);
        h.addEventListener('mousedown', (e) => onResizeDown(e, direction));
        return h;
    };

    // Ensure handles exist
    if (!el.querySelector('.resize-handle-se')) {
        createHandle('se-resize', { width: '15px', height: '15px', right: '0', bottom: '0' }, 'se'); // Bottom-Right
        createHandle('e-resize', { width: '5px', height: '100%', right: '0', top: '0' }, 'e');   // Right
        createHandle('w-resize', { width: '5px', height: '100%', left: '0', top: '0' }, 'w');    // Left
        createHandle('sw-resize', { width: '15px', height: '15px', left: '0', bottom: '0' }, 'sw'); // Bottom-Left
    }

    let isResizing = false;
    let startW, startH, resizeStartX, resizeStartY, startLeft;
    let currentDir = '';

    const onResizeDown = (e, dir) => {
        isResizing = true;
        currentDir = dir;
        resizeStartX = e.clientX;
        resizeStartY = e.clientY;
        startW = el.offsetWidth;
        startH = el.offsetHeight;
        startLeft = el.offsetLeft;

        document.addEventListener('mousemove', onResizeMove);
        document.addEventListener('mouseup', onResizeUp);
        e.stopPropagation();
        e.preventDefault();
    };

    const onResizeMove = (e) => {
        if (!isResizing) return;

        const dx = e.clientX - resizeStartX;
        const dy = e.clientY - resizeStartY;

        let newW = startW;
        let newH = startH;
        let newLeft = startLeft;

        // Handle Horizontal
        if (currentDir.includes('e')) {
            newW = startW + dx;
        } else if (currentDir.includes('w')) {
            newW = startW - dx;
            newLeft = startLeft + dx;
        }

        // Handle Vertical (only for bottom corners/edges ideally, but here corners handle height too)
        // User asked for "Left, Bottom-Left, Right" resizing.
        // 'se', 'sw' involve height change. 'e', 'w' usually just width?
        // Assuming 'Right' means drag right edge -> width change.
        // 'Bottom-Left' means drag corner -> width & height change.
        if (currentDir.includes('s')) {
            newH = startH + dy;
        }

        // Apply constraints
        if (newW > 200 && newH > 200) {
            el.style.width = `${newW}px`;
            el.style.height = `${newH}px`;
            if (currentDir.includes('w')) {
                el.style.left = `${newLeft}px`;
            }

            // 通知调用方同步 Three.js 相机宽高比与渲染尺寸
            if (onResize) onResize(newW, newH);
        }
    };

    const onResizeUp = () => {
        isResizing = false;
        document.removeEventListener('mousemove', onResizeMove);
        document.removeEventListener('mouseup', onResizeUp);
    };
}