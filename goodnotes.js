class GoodnotesDocument {

    constructor(arrayBuffer) {

        this.originalBuffer = arrayBuffer;

        this.zip = new JSZip();

        this.loaded = false;

        this.entries = [];
    }


    async load() {

        this.zip = await JSZip.loadAsync(
            this.originalBuffer
        );

        this.entries = Object.keys(
            this.zip.files
        );

        this.loaded = true;

        return this;
    }


    getEntryNames() {

        return this.entries;
    }


    async getEntry(name) {

        const file = this.zip.file(name);

        if (!file) {
            return null;
        }

        return await file.async("uint8array");
    }


    addFile(
        name,
        data
    ) {

        this.zip.file(
            name,
            data
        );
    }


    async export() {

        if (!this.loaded) {
            throw new Error(
                "Goodnotes document has not been loaded."
            );
        }

        return await this.zip.generateAsync({

            type: "blob",

            compression: "DEFLATE",

            compressionOptions: {
                level: 6
            }

        });
    }


    async inspect() {

        const result = [];

        for (const name of this.entries) {

            const file = this.zip.file(name);

            if (!file) {
                continue;
            }

            const data =
                await file.async("uint8array");

            result.push({

                name,

                size: data.length

            });

        }

        return result;
    }

}
