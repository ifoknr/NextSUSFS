# shellcheck disable=SC2154
# shellcheck disable=SC2148
sleep 1
PERSISTENT_DIR=/data/adb/nextsusfs

remove_directory() {
	if [[ -z "$1" ]]; then
		return 1
	fi

	# INFO: Only plain package names. The list is read as root and fed to rm -rf, so a
	#         line like ".." or "x/../.." would wipe all of Android/data, media and obb.
	case "$1" in
		.* | *[!A-Za-z0-9._]*) return 1 ;;
	esac

	local TARGET1="/storage/emulated/0/Android/data/$1"
	local TARGET2="/storage/emulated/0/Android/media/$1"
	local TARGET3="/storage/emulated/0/Android/obb/$1"
	rm -rf "${TARGET1}" "${TARGET2}" "${TARGET3}"
}

# Load remove_sus_dir_sdcard_android_data_media_obb.txt
if [[ -e "${PERSISTENT_DIR}/remove_sus_dir_sdcard_android_data_media_obb.txt" ]]; then
	while IFS= read -r line; do
		# Skip empty lines or comments
		[[ -z "${line// /}" || "${line// /}" == "#"* ]] && continue

		remove_directory "${line}"
	done < "${PERSISTENT_DIR}/remove_sus_dir_sdcard_android_data_media_obb.txt"
fi
