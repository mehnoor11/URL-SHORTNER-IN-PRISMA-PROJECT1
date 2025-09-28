//import { getLinkByCode, loadLinks, saveLink, deleteLinkByCode, findShortLinkById, updateShortCode } from "../model/shortner.model.js";
import crypto from 'crypto';
import {
  loadLinks,
  getLinkByShortCode,
  insertShortLink,
  updateShortCode,
  findShortLinkById,
  deleteShortLinkByCode,
} from '../services/shortner.services.js';

// =============================
// Get Shortener Page (list links)
// =============================
export async function getShortnerPage(req, res) {
  try {
    console.log('req.user in list-----------', req.user);
    const links = await loadLinks(req.user?.id); // ✅ load only logged-in user's links
    console.log('links in list-----------', links);
    console.log('req.user in list-----------', req.user);
    console.log('req.session in list-----------', req.session);

    return res.render('index', {
      user: req.user || null,
      links,
      errors: [],
      host: req.get('host'),
      currentPage: 1,
      totalPages: 1,
    });
  } catch (error) {
    console.log(error);
    return res.status(500).send('Internal Server Error');
  }
}

// =============================
// Post Shortener Page (create short link)
// =============================
export async function postShortnerPage(req, res) {
  try {
    const { shortcode, URL } = req.body;

    // ✅ generate random code if not provided
    const finalShortCode = shortcode || crypto.randomBytes(4).toString('hex');

    // ✅ get userId from logged-in user
    const userId = req.user.id;

    // ✅ load existing links for this user
    const links = await loadLinks(userId);

    // ✅ check duplicate shortCode
    const exists = links?.find((link) => link.shortCode === finalShortCode);
    if (exists) {
      return res
        .status(400)
        .send(
          '<h1>Url with Shortcode already exists. Please choose another. <a href="/">Go Back</a></h1>'
        );
    }

    // ✅ insert new link
    await insertShortLink({
      shortCode: finalShortCode, // ✅ camelCase
      Url: URL, // ✅ use "url", not "URL"
      userId: userId,
    });

    return res.redirect('/');
  } catch (error) {
    console.log(error);
    return res.status(500).send('Internal Server Error');
  }
}

// =============================
// Redirect to original URL
// =============================
export async function redirectToShortLink(req, res) {
  try {
    const { shortCode } = req.params;

    const link = await getLinkByShortCode(shortCode);

    if (!link) return res.status(404).send('Link not found');

    return res.redirect(link.Url);
  } catch (error) {
    console.log(error);
    return res.status(500).send('Internal Server Error');
  }
}

// =============================
// Delete short link
// =============================
export async function deleteShortLink(req, res) {
  try {
    const { id } = req.params;
    const result = await deleteShortLinkByCode(id);

    if (!result) return res.status(404).send('Link not found');

    return res.redirect('/');
  } catch (error) {
    console.log(error);
    return res.status(500).send('Internal Server Error');
  }
}

// =============================
// Edit short link (GET page)
// =============================
export const getShortenerEditPage = async (req, res) => {
  const { id } = req.params;
  try {
    const shortLink = await findShortLinkById(id);
    if (!shortLink) return res.status(404).send('Short link not found');

    res.render('edit-shortLink', {
      user: req.user || null,
      id: shortLink.id,
      url: shortLink.Url,
      shortCode: shortLink.shortCode,
      errors: [],
    });
  } catch (err) {
    console.error(err);
    return res.status(500).send('Internal server error');
  }
};

// =============================
// Edit short link (POST update)
// =============================
export const postShortenerEditPage = async (req, res) => {
  const { id } = req.params;
  try {
    const { url, shortCode } = req.body;
    console.log('id----------', id);
    console.log('req.body---------', req.body);
    const newUpdateShortCode = await updateShortCode({ id, url, shortCode });
    if (!newUpdateShortCode)
      return res.status(404).send('Short link not found');

    res.redirect('/');
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      req.flash('errors', 'Shortcode already exists, please choose another');
      return res.redirect(`/edit/${id}`);
    }

    console.error(err);
    return res.status(500).send('Internal server error');
  }
};
