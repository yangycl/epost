// Get references to the HTML elements

let startButton:unknown = document.getElementById("start") ;
let hintParagraph:unknown = document.getElementById("hint") ;
let statusParagraph:unknown = document.getElementById("status") ;
let uploadInput:unknown = document.getElementById("upload") ;

if (!(startButton instanceof HTMLButtonElement) || !(hintParagraph instanceof HTMLParagraphElement) || !(statusParagraph instanceof HTMLParagraphElement) || !(uploadInput instanceof HTMLInputElement)) {
    throw new Error("One or more HTML elements are not found or have incorrect types.");
}

// defind find the endpoint number for the device function
function findEndpointNumber(device: USBDevice): number {
    device.configuration?.interfaces.forEach((iface: USBInterface) => {
        // 注意：這裡要跑 alternates 迴圈，裡面才有 endpoints
        iface.alternates.forEach((alt: USBAlternateInterface) => {
            alt.endpoints.forEach((ep: USBEndpoint) => {
            if (ep.direction === 'out') {
                console.log(`找到一個可用的傳出端點，編號(endpointNumber)為: ${ep.endpointNumber}`);
                return ep.endpointNumber;
            }
            });
        });
    });

    throw new Error("No suitable endpoint found.");
}

// listener for typec connection event
startButton.addEventListener("click", async () => {
    // Check if the WebUSB API is available
    if (!navigator.usb && startButton instanceof HTMLButtonElement && hintParagraph instanceof HTMLParagraphElement && statusParagraph instanceof HTMLParagraphElement) {
        statusParagraph.textContent = "WebUSB is not supported in this browser.";
        return;
    }
    if (startButton instanceof HTMLButtonElement && hintParagraph instanceof HTMLParagraphElement && statusParagraph instanceof HTMLParagraphElement) {
        statusParagraph.textContent = "Requesting USB device...";
    }
    // Request the user to select a USB device
    try {
        const device = await navigator.usb.requestDevice({ filters: [] });
        if (startButton instanceof HTMLButtonElement && hintParagraph instanceof HTMLParagraphElement && statusParagraph instanceof HTMLParagraphElement) {
            statusParagraph.textContent = `Device selected: ${device.productName}`;
        }

        // Open the device
        await device.open();
        // transfer file to the selected device
        if (uploadInput instanceof HTMLInputElement && uploadInput.files && uploadInput.files.length > 0) {
            const files = uploadInput.files;
            for (let file of files) {
                // Read the file as an ArrayBuffer
                const arrayBuffer = await file.arrayBuffer();
                // Here you would send the arrayBuffer to the USB device
                if (startButton instanceof HTMLButtonElement && hintParagraph instanceof HTMLParagraphElement && statusParagraph instanceof HTMLParagraphElement) {
                    statusParagraph.textContent = `File ${file.name} read successfully. Ready to send to device.`;
                }
                // chunk the arrayBuffer and send it to the device in parts if necessary
                const chunkSize = 1024; // 1KB chunks
                for (let i = 0; i < arrayBuffer.byteLength; i += chunkSize) {
                    const chunk = arrayBuffer.slice(i, i + chunkSize);
                    // Send the chunk to the USB device
                    let endpointNumber = findEndpointNumber(device); // Replace with the correct endpoint number for your device
                    await device.transferOut(endpointNumber, chunk);
                }
            }
        }
    } catch (error) {
        if (startButton instanceof HTMLButtonElement && hintParagraph instanceof HTMLParagraphElement && statusParagraph instanceof HTMLParagraphElement) {
            statusParagraph.textContent = "No device selected.";
        }
    }

    // Proceed with USB communication
});