/**
 * graph.js - Physics-based interactive connections network graph
 * Visualizes the relationship between Vault files, Journal entries, and Planner tasks.
 */

export class ConnectionsGraph {
    constructor(canvasId, tooltipId) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.tooltip = document.getElementById(tooltipId);
        
        this.nodes = [];
        this.links = [];
        this.draggingNode = null;
        this.hoveredNode = null;
        this.animationId = null;
        this.isActive = false;

        // Color mapping
        this.colors = {
            tag: '#cbd5e1',
            file: '#06b6d4',
            journal: '#ec4899',
            planner: '#a855f7',
            link: 'rgba(255, 255, 255, 0.06)'
        };

        this.tagColors = {
            career: '#06b6d4',
            youtube: '#ec4899',
            fitness: '#3b82f6',
            personal: '#a855f7'
        };

        this.setupEvents();
    }

    /**
     * Re-dimension canvas resolution to match client bounding box
     */
    resize() {
        const rect = this.canvas.parentElement.getBoundingClientRect();
        this.canvas.width = rect.width;
        this.canvas.height = rect.height;
    }

    /**
     * Sets up mouse listeners for hover and click-drag physics
     */
    setupEvents() {
        const getMousePos = (e) => {
            const rect = this.canvas.getBoundingClientRect();
            return {
                x: e.clientX - rect.left,
                y: e.clientY - rect.top
            };
        };

        this.canvas.addEventListener('mousemove', (e) => {
            if (!this.isActive) return;
            const mouse = getMousePos(e);

            // Handle Node dragging
            if (this.draggingNode) {
                this.draggingNode.x = mouse.x;
                this.draggingNode.y = mouse.y;
                this.draggingNode.vx = 0;
                this.draggingNode.vy = 0;
                return;
            }

            // Detect Node hovering
            let foundHover = null;
            for (let node of this.nodes) {
                const dx = node.x - mouse.x;
                const dy = node.y - mouse.y;
                const dist = Math.sqrt(dx*dx + dy*dy);
                if (dist < node.radius + 4) {
                    foundHover = node;
                    break;
                }
            }

            this.hoveredNode = foundHover;
            
            if (foundHover) {
                this.canvas.style.cursor = 'pointer';
                this.showTooltip(e, foundHover);
            } else {
                this.canvas.style.cursor = 'grab';
                this.hideTooltip();
            }
        });

        this.canvas.addEventListener('mousedown', (e) => {
            if (this.hoveredNode) {
                this.draggingNode = this.hoveredNode;
                this.canvas.style.cursor = 'grabbing';
            }
        });

        window.addEventListener('mouseup', () => {
            if (this.draggingNode) {
                this.draggingNode = null;
                this.canvas.style.cursor = 'grab';
            }
        });

        // Double-click to execute action
        this.canvas.addEventListener('dblclick', () => {
            if (this.hoveredNode && this.onNodeDoubleClicked) {
                this.onNodeDoubleClicked(this.hoveredNode);
            }
        });
    }

    showTooltip(e, node) {
        const rect = this.canvas.getBoundingClientRect();
        this.tooltip.style.left = `${e.clientX - rect.left + 15}px`;
        this.tooltip.style.top = `${e.clientY - rect.top + 15}px`;
        
        let typeBadge = `<span style="color:${this.colors[node.type]}; font-weight:bold; text-transform:uppercase; font-size:0.7rem;">${node.type}</span>`;
        let textDetails = node.label;

        if (node.type === 'file') {
            textDetails = `<strong>${node.label}</strong><br>Type: ${node.originalItem.type}`;
        } else if (node.type === 'journal') {
            textDetails = `<strong>${node.label}</strong><br>Mood: ${node.originalItem.mood}<br><span style="color:#94a3b8; font-style:italic;">Double-click to open diary</span>`;
        } else if (node.type === 'planner') {
            textDetails = `<strong>${node.label}</strong><br>Date: ${node.originalItem.date}<br><span style="color:#94a3b8; font-style:italic;">Category: ${node.originalItem.tag}</span>`;
        } else if (node.type === 'tag') {
            textDetails = `Tag Hub: <strong>#${node.label}</strong>`;
        }

        this.tooltip.innerHTML = `${typeBadge}<br>${textDetails}`;
        this.tooltip.style.display = 'block';
        this.tooltip.style.opacity = '1';
    }

    hideTooltip() {
        this.tooltip.style.display = 'none';
        this.tooltip.style.opacity = '0';
    }

    /**
     * Builds nodes and link mapping from DB files, journals, and tasks.
     */
    setData(files, journals, planner) {
        this.nodes = [];
        this.links = [];

        const centerX = this.canvas.width / 2;
        const centerY = this.canvas.height / 2;

        const tagSet = new Set();
        const tagMap = {};

        // 1. Process files
        files.forEach(file => {
            // Determine tags
            let tags = [];
            const nameLower = file.name.toLowerCase();
            if (nameLower.includes('python') || nameLower.includes('code') || nameLower.includes('study')) tags.push('career');
            else if (nameLower.includes('mythology') || nameLower.includes('hanuman') || nameLower.includes('video') || nameLower.includes('script')) tags.push('youtube');
            else if (file.type.startsWith('audio/')) tags.push('personal');
            else tags.push('personal');

            const id = `file-${file.id}`;
            this.nodes.push({
                id,
                label: file.name,
                type: 'file',
                radius: 12,
                x: centerX + (Math.random() - 0.5) * 200,
                y: centerY + (Math.random() - 0.5) * 200,
                vx: 0,
                vy: 0,
                tags,
                originalItem: file
            });

            tags.forEach(t => tagSet.add(t));
        });

        // 2. Process journals
        journals.forEach(entry => {
            let tags = [entry.mood];
            // Infer other tags
            const text = (entry.title + ' ' + entry.content).toLowerCase();
            if (text.includes('python') || text.includes('interview')) tags.push('career');
            if (text.includes('mythology') || text.includes('hanuman') || text.includes('youtube')) tags.push('youtube');

            const id = `journal-${entry.id}`;
            this.nodes.push({
                id,
                label: entry.title,
                type: 'journal',
                radius: 14,
                x: centerX + (Math.random() - 0.5) * 200,
                y: centerY + (Math.random() - 0.5) * 200,
                vx: 0,
                vy: 0,
                tags,
                originalItem: entry
            });

            tags.forEach(t => tagSet.add(t));
        });

        // 3. Process planner
        planner.forEach(event => {
            const tags = [event.tag];
            const id = `planner-${event.id}`;
            this.nodes.push({
                id,
                label: event.title,
                type: 'planner',
                radius: 12,
                x: centerX + (Math.random() - 0.5) * 200,
                y: centerY + (Math.random() - 0.5) * 200,
                vx: 0,
                vy: 0,
                tags,
                originalItem: event
            });

            tags.forEach(t => tagSet.add(t));
        });

        // 4. Create Hub nodes for all Tags
        tagSet.forEach(tag => {
            const id = `tag-${tag}`;
            const node = {
                id,
                label: tag,
                type: 'tag',
                radius: 20,
                x: centerX + (Math.random() - 0.5) * 300,
                y: centerY + (Math.random() - 0.5) * 300,
                vx: 0,
                vy: 0,
                tags: []
            };
            this.nodes.push(node);
            tagMap[tag] = node;
        });

        // 5. Connect items to Tag Hubs
        this.nodes.forEach(node => {
            if (node.type === 'tag') return;
            node.tags.forEach(tag => {
                const tagNode = tagMap[tag];
                if (tagNode) {
                    this.links.push({
                        source: node,
                        target: tagNode,
                        tag: tag
                    });
                }
            });
        });
    }

    /**
     * Start physics updates and canvas drawing loop
     */
    start() {
        this.isActive = true;
        this.resize();
        
        const tick = () => {
            if (!this.isActive) return;
            this.updatePhysics();
            this.draw();
            this.animationId = requestAnimationFrame(tick);
        };
        
        cancelAnimationFrame(this.animationId);
        this.animationId = requestAnimationFrame(tick);
    }

    /**
     * Stop drawing loop
     */
    stop() {
        this.isActive = false;
        cancelAnimationFrame(this.animationId);
    }

    /**
     * 2D force-directed layout computation
     */
    updatePhysics() {
        const width = this.canvas.width;
        const height = this.canvas.height;
        const centerX = width / 2;
        const centerY = height / 2;

        const kRepel = 450;      // Repulsion force constant
        const kAttract = 0.025;   // Attraction spring constant
        const targetDist = 95;   // Natural spring rest length
        const damping = 0.82;     // Damping drag

        // 1. Node Repulsion (push ALL nodes apart)
        for (let i = 0; i < this.nodes.length; i++) {
            const nodeA = this.nodes[i];
            for (let j = i + 1; j < this.nodes.length; j++) {
                const nodeB = this.nodes[j];

                const dx = nodeB.x - nodeA.x;
                const dy = nodeB.y - nodeA.y;
                const dist = Math.sqrt(dx*dx + dy*dy) || 1;

                if (dist < 280) {
                    // Force inversely proportional to distance
                    const force = kRepel / (dist * dist);
                    const fx = dx * force;
                    const fy = dy * force;

                    nodeA.vx -= fx;
                    nodeA.vy -= fy;
                    nodeB.vx += fx;
                    nodeB.vy += fy;
                }
            }
        }

        // 2. Link Attraction (pull connected nodes closer)
        this.links.forEach(link => {
            const nodeA = link.source;
            const nodeB = link.target;

            // Skip updating positions of dragged nodes
            if (nodeA === this.draggingNode || nodeB === this.draggingNode) return;

            const dx = nodeB.x - nodeA.x;
            const dy = nodeB.y - nodeA.y;
            const dist = Math.sqrt(dx*dx + dy*dy) || 1;

            // Spring force calculation
            const force = (dist - targetDist) * kAttract;
            const fx = (dx / dist) * force;
            const fy = (dy / dist) * force;

            nodeA.vx += fx;
            nodeA.vy += fy;
            nodeB.vx -= fx;
            nodeB.vy -= fy;
        });

        // 3. Update Velocities, Damping, and Position boundaries
        this.nodes.forEach(node => {
            if (node === this.draggingNode) return;

            // Centering gravity force (pull toward center of view)
            const dxCenter = centerX - node.x;
            const dyCenter = centerY - node.y;
            node.vx += dxCenter * 0.0015;
            node.vy += dyCenter * 0.0015;

            // Apply velocity damping (friction)
            node.vx *= damping;
            node.vy *= damping;

            // Apply integration step
            node.x += node.vx;
            node.y += node.vy;

            // Bounce / slide against canvas edge boundaries
            const border = 25;
            if (node.x < border) { node.x = border; node.vx *= -0.2; }
            if (node.x > width - border) { node.x = width - border; node.vx *= -0.2; }
            if (node.y < border) { node.y = border; node.vy *= -0.2; }
            if (node.y > height - border) { node.y = height - border; node.vy *= -0.2; }
        });
    }

    /**
     * Draws nodes, springs, and glow halos on canvas context
     */
    draw() {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // 1. Draw Links
        ctx.lineWidth = 1.5;
        this.links.forEach(link => {
            const nodeA = link.source;
            const nodeB = link.target;
            
            // Pick tag color or fallback to default
            const linkColor = this.tagColors[link.tag] || '#ffffff';
            ctx.strokeStyle = convertHexToRgba(linkColor, 0.18);
            
            ctx.beginPath();
            ctx.moveTo(nodeA.x, nodeA.y);
            ctx.lineTo(nodeB.x, nodeB.y);
            ctx.stroke();
        });

        // 2. Draw Nodes
        this.nodes.forEach(node => {
            const color = this.colors[node.type] || '#ffffff';
            const isHovered = (node === this.hoveredNode);
            const isDragged = (node === this.draggingNode);

            // Draw glowing halo shadow
            ctx.save();
            ctx.beginPath();
            ctx.arc(node.x, node.y, node.radius, 0, Math.PI * 2);
            
            ctx.shadowBlur = (isHovered || isDragged) ? 22 : 12;
            ctx.shadowColor = (node.type === 'tag') ? this.tagColors[node.label] || color : color;
            ctx.fillStyle = (node.type === 'tag') ? this.tagColors[node.label] || color : color;
            ctx.fill();
            ctx.restore();

            // Draw solid inner core for tag nodes
            if (node.type === 'tag') {
                ctx.fillStyle = '#070709';
                ctx.beginPath();
                ctx.arc(node.x, node.y, node.radius - 5, 0, Math.PI * 2);
                ctx.fill();
            }

            // Draw Node Text Labels
            ctx.fillStyle = '#f8fafc';
            ctx.font = node.type === 'tag' ? 'bold 11px Outfit' : '10px Inter';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';

            if (node.type === 'tag') {
                // Show tag name in capital letters inside node
                ctx.fillStyle = this.tagColors[node.label] || color;
                ctx.fillText(`#${node.label.toUpperCase()}`, node.x, node.y);
            } else if (isHovered || isDragged) {
                // Show floating text label above hovered nodes
                ctx.fillText(node.label.substring(0, 20) + (node.label.length > 20 ? '...' : ''), node.x, node.y - node.radius - 8);
            }
        });
    }
}

// Helper to convert hexadecimal to RGBA
function convertHexToRgba(hex, alpha) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
