#!/bin/bash

# Check if a directory was provided, otherwise use the current directory
TARGET_DIR="${1:-.}"
OUTPUT_FILE="combined_contents.txt"

# Clear the output file if it already exists
> "$OUTPUT_FILE"

# Find all files recursively and loop through them
find "$TARGET_DIR" -type f | while read -r file; do
    # Skip the output file itself if it's in the target directory
    if [[ "$(basename "$file")" == "$OUTPUT_FILE" ]]; then
        continue
    fi

    # Write the header with the file path/name
    echo -e "## $file\n" >> "$OUTPUT_FILE"
    
    # Append the content of the file followed by a couple of newlines for spacing
    cat "$file" >> "$OUTPUT_FILE"
    echo -e "\n\n" >> "$OUTPUT_FILE"
done

echo "Done! All contents have been written to $OUTPUT_FILE"