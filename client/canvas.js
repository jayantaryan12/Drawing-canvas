export class CanvasManager {
    constructor(canvasElement) {
        this.canvas = canvasElement;
        this.ctx = canvasElement.getContext('2d', { willReadFrequently: false });
        this.isDrawing = false;
        this.currentPath = [];

        this.tool = 'brush';
        this.color = '#000000';
        this.size = 5;

        this.lastX = 0;
        this.lastY = 0;

        this.operations = [];
        this.currentOperationIndex = -1;

        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
    }

    resizeCanvas() {
        const wrapper = this.canvas.parentElement;
        const rect = wrapper.getBoundingClientRect();

        const imageData = this.ctx.getImageData(0, 0, this.canvas.width, this.canvas.height);

        this.canvas.width = rect.width;
        this.canvas.height = rect.height;

        this.ctx.putImageData(imageData, 0, 0);

        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';
    }

    setTool(tool) {
        this.tool = tool;
    }

    setColor(color) {
        this.color = color;
    }

    setSize(size) {
        this.size = size;
    }

    startDrawing(x, y) {
        this.isDrawing = true;
        this.lastX = x;
        this.lastY = y;
        this.currentPath = [{
            x,
            y,
            type: 'start'
        }];
    }

    draw(x, y) {
        if (!this.isDrawing) return null;

        const points = this.interpolatePoints(this.lastX, this.lastY, x, y);

        this.ctx.globalCompositeOperation = this.tool === 'eraser' ? 'destination-out' : 'source-over';
        this.ctx.strokeStyle = this.color;
        this.ctx.lineWidth = this.size;

        this.ctx.beginPath();
        this.ctx.moveTo(this.lastX, this.lastY);
        this.ctx.lineTo(x, y);
        this.ctx.stroke();

        this.currentPath.push({
            x,
            y,
            type: 'move'
        });

        this.lastX = x;
        this.lastY = y;

        return {
            points,
            color: this.color,
            size: this.size,
            tool: this.tool
        };
    }

    stopDrawing() {
        if (!this.isDrawing) return null;

        this.isDrawing = false;

        if (this.currentPath.length > 1) {
            const operation = {
                type: 'draw',
                tool: this.tool,
                color: this.color,
                size: this.size,
                path: this.currentPath,
                timestamp: Date.now()
            };

            this.operations.splice(this.currentOperationIndex + 1);
            this.operations.push(operation);
            this.currentOperationIndex++;

            const result = { ...operation };
            this.currentPath = [];
            return result;
        }

        this.currentPath = [];
        return null;
    }

    interpolatePoints(x1, y1, x2, y2) {
        const points = [];
        const dx = x2 - x1;
        const dy = y2 - y1;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const steps = Math.max(Math.floor(distance / 2), 1);

        for (let i = 0; i <= steps; i++) {
            const t = i / steps;
            points.push({
                x: x1 + dx * t,
                y: y1 + dy * t
            });
        }

        return points;
    }

    drawRemotePath(pathData) {
        const { points, color, size, tool } = pathData;

        this.ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
        this.ctx.strokeStyle = color;
        this.ctx.lineWidth = size;
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';

        if (points.length < 2) return;

        this.ctx.beginPath();
        this.ctx.moveTo(points[0].x, points[0].y);

        for (let i = 1; i < points.length; i++) {
            this.ctx.lineTo(points[i].x, points[i].y);
        }

        this.ctx.stroke();
    }

    drawOperation(operation) {
        if (operation.type === 'clear') {
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
            return;
        }

        const { tool, color, size, path } = operation;

        this.ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
        this.ctx.strokeStyle = color;
        this.ctx.lineWidth = size;
        this.ctx.lineCap = 'round';
        this.ctx.lineJoin = 'round';

        this.ctx.beginPath();

        for (let i = 0; i < path.length; i++) {
            const point = path[i];
            if (point.type === 'start' || i === 0) {
                this.ctx.moveTo(point.x, point.y);
            } else {
                this.ctx.lineTo(point.x, point.y);
            }
        }

        this.ctx.stroke();
    }

    undo() {
        if (this.currentOperationIndex < 0) return null;

        const undoneOperation = this.operations[this.currentOperationIndex];
        this.currentOperationIndex--;

        this.redrawCanvas();

        return undoneOperation;
    }

    redo() {
        if (this.currentOperationIndex >= this.operations.length - 1) return null;

        this.currentOperationIndex++;
        const redoneOperation = this.operations[this.currentOperationIndex];

        this.drawOperation(redoneOperation);

        return redoneOperation;
    }

    redrawCanvas() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        for (let i = 0; i <= this.currentOperationIndex; i++) {
            this.drawOperation(this.operations[i]);
        }
    }

    addRemoteOperation(operation) {
        this.operations.splice(this.currentOperationIndex + 1);
        this.operations.push(operation);
        this.currentOperationIndex++;

        this.drawOperation(operation);
    }

    removeOperationById(operationId) {
        const index = this.operations.findIndex(op => op.id === operationId);
        if (index === -1) return;

        this.operations.splice(index, 1);
        if (this.currentOperationIndex >= index) {
            this.currentOperationIndex--;
        }

        this.redrawCanvas();
    }

    syncOperations(operations) {
        this.operations = operations;
        this.currentOperationIndex = operations.length - 1;
        this.redrawCanvas();
    }

    clearCanvas() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        const clearOp = {
            type: 'clear',
            timestamp: Date.now()
        };

        this.operations.splice(this.currentOperationIndex + 1);
        this.operations.push(clearOp);
        this.currentOperationIndex++;

        return clearOp;
    }

    getCanvasState() {
        return {
            operations: this.operations,
            currentIndex: this.currentOperationIndex
        };
    }
}
